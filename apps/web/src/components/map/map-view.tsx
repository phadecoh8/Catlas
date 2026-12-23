'use client';

import {
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Compass,
  Minus,
  Plus,
} from 'lucide-react';
import type {
  Circle,
  CircleMarker,
  Map as LeafletMap,
  Marker,
  Polyline,
} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  distanceInMetres,
  type Coordinate,
} from '@/lib/geo';
import {
  OSM_ATTRIBUTION,
  getOsmTileUrl,
} from '@/lib/osm-map';
import {
  createDestinationPin,
} from './destination-pin';
import {
  createRouteTrail,
} from './route-trail';

type LeafletModule = typeof import('leaflet');

type MapViewProps = {
  origin: Coordinate | null;
  originAccuracy?: number | null;
  destination: Coordinate;
  destinationLabel: string;
  route: readonly Coordinate[] | null;
};

const REFRAME_ORIGIN_DISTANCE_METRES = 250;

function resolveLeaflet(loaded: LeafletModule): LeafletModule {
  const maybeWrapped = loaded as LeafletModule & {
    default?: LeafletModule;
  };

  return maybeWrapped.default ?? loaded;
}

function fitViewToCoordinates(
  map: LeafletMap,
  leaflet: LeafletModule,
  coordinates: readonly Coordinate[],
): void {
  if (coordinates.length === 0) {
    return;
  }

  const points: Array<[number, number]> = [];

  for (const coordinate of coordinates) {
    points.push([
      coordinate.lat,
      coordinate.lng,
    ]);
  }

  map.fitBounds(
    leaflet.latLngBounds(points),
    {
      padding: [
        44,
        44,
      ],
      maxZoom: 17,
    },
  );
}

export function MapView({
  origin,
  originAccuracy = null,
  destination,
  destinationLabel,
  route,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const originMarkerRef = useRef<CircleMarker | null>(null);
  const accuracyCircleRef = useRef<Circle | null>(null);
  const destinationMarkerRef = useRef<Marker | null>(null);
  const routeLineRef = useRef<Polyline | null>(null);
  const lastFramedOriginRef = useRef<Coordinate | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [mapError, setMapError] = useState('');

  const initialDestinationRef = useRef(destination);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;
    let resizeObserver: ResizeObserver | null = null;

    async function start() {
      try {
        const loaded = await import('leaflet');
        const leaflet = resolveLeaflet(loaded);

        if (cancelled || !containerRef.current) {
          return;
        }

        const initialDestination = initialDestinationRef.current;

        map = leaflet
          .map(containerRef.current, {
            zoomControl: false,
          })
          .setView(
            [
              initialDestination.lat,
              initialDestination.lng,
            ],
            16,
          );
        mapRef.current = map;
        leafletRef.current = leaflet;

        leaflet
          .tileLayer(getOsmTileUrl(), {
            maxZoom: 19,
            attribution: OSM_ATTRIBUTION,
          })
          .addTo(map);

        if (typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => {
            map?.invalidateSize();
          });
          resizeObserver.observe(containerRef.current);
        }

        setIsReady(true);
      } catch {
        if (!cancelled) {
          setMapError(
            'We could not load the map. Check your connection and try again.',
          );
        }
      }
    }

    void start();

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      mapRef.current = null;
      leafletRef.current = null;
      originMarkerRef.current = null;
      accuracyCircleRef.current = null;
      destinationMarkerRef.current = null;
      routeLineRef.current = null;
      lastFramedOriginRef.current = null;
      map?.remove();
      map = null;
    };
  }, []);

  useEffect(() => {
    if (!isReady) {
      return;
    }

    const leaflet = leafletRef.current;
    const map = mapRef.current;

    if (!leaflet || !map) {
      return;
    }

    const icon = createDestinationPin(leaflet, destinationLabel);

    if (destinationMarkerRef.current) {
      destinationMarkerRef.current.setLatLng([
        destination.lat,
        destination.lng,
      ]);
      destinationMarkerRef.current.setIcon(icon);
      return;
    }

    destinationMarkerRef.current = leaflet
      .marker(
        [
          destination.lat,
          destination.lng,
        ],
        {
          icon,
          keyboard: false,
          title: destinationLabel,
        },
      )
      .addTo(map);
  }, [
    destination.lat,
    destination.lng,
    destinationLabel,
    isReady,
  ]);

  const originLat = origin?.lat ?? null;
  const originLng = origin?.lng ?? null;
  const destinationLat = destination.lat;
  const destinationLng = destination.lng;

  useEffect(() => {
    if (!isReady) {
      return;
    }

    const leaflet = leafletRef.current;
    const map = mapRef.current;

    if (!leaflet || !map) {
      return;
    }

    if (originLat === null || originLng === null) {
      originMarkerRef.current?.remove();
      originMarkerRef.current = null;
      accuracyCircleRef.current?.remove();
      accuracyCircleRef.current = null;
      lastFramedOriginRef.current = null;
      return;
    }

    const coordinate: Coordinate = {
      lat: originLat,
      lng: originLng,
    };
    const latLng: [number, number] = [
      originLat,
      originLng,
    ];

    if (originMarkerRef.current) {
      originMarkerRef.current.setLatLng(latLng);
    } else {
      originMarkerRef.current = leaflet
        .circleMarker(
          latLng,
          {
            radius: 8,
            color: '#ffffff',
            weight: 3,
            fillColor: '#1d4ed8',
            fillOpacity: 1,
            interactive: false,
            className: 'user-location-dot',
          },
        )
        .addTo(map);
    }

    const accuracy = originAccuracy ?? 0;

    if (Number.isFinite(accuracy) && accuracy > 0) {
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.setLatLng(latLng);
        accuracyCircleRef.current.setRadius(accuracy);
      } else {
        accuracyCircleRef.current = leaflet
          .circle(
            latLng,
            {
              radius: accuracy,
              color: '#3b82f6',
              weight: 1,
              opacity: 0.35,
              fillColor: '#60a5fa',
              fillOpacity: 0.14,
              interactive: false,
              className: 'user-location-accuracy',
            },
          )
          .addTo(map);
        accuracyCircleRef.current.bringToBack();
      }
    } else if (accuracyCircleRef.current) {
      accuracyCircleRef.current.remove();
      accuracyCircleRef.current = null;
    }

    const lastFramed = lastFramedOriginRef.current;

    if (
      lastFramed === null
      || distanceInMetres(lastFramed, coordinate)
        >= REFRAME_ORIGIN_DISTANCE_METRES
    ) {
      lastFramedOriginRef.current = coordinate;
      fitViewToCoordinates(
        map,
        leaflet,
        [
          {
            lat: destinationLat,
            lng: destinationLng,
          },
          coordinate,
        ],
      );
    }
  }, [
    destinationLat,
    destinationLng,
    isReady,
    originAccuracy,
    originLat,
    originLng,
  ]);

  useEffect(() => {
    if (!isReady) {
      return;
    }

    const leaflet = leafletRef.current;
    const map = mapRef.current;

    if (!leaflet || !map) {
      return;
    }

    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }

    if (!route || route.length < 2) {
      return;
    }

    const trail = createRouteTrail(leaflet, route);

    if (!trail) {
      return;
    }

    trail.addTo(map);
    routeLineRef.current = trail;
    fitViewToCoordinates(
      map,
      leaflet,
      [
        {
          lat: destinationLat,
          lng: destinationLng,
        },
        ...route,
      ],
    );
  }, [
    destinationLat,
    destinationLng,
    isReady,
    route,
  ]);

  function centreMap() {
    const map = mapRef.current;
    const leaflet = leafletRef.current;

    if (!map || !leaflet) {
      return;
    }

    const coordinates: Coordinate[] = [
      {
        lat: destinationLat,
        lng: destinationLng,
      },
    ];

    if (originLat !== null && originLng !== null) {
      coordinates.push({
        lat: originLat,
        lng: originLng,
      });
    }

    if (route) {
      coordinates.push(...route);
    }

    fitViewToCoordinates(map, leaflet, coordinates);
  }

  return (
    <div className="map-frame">
      <div
        className="map-canvas"
        ref={containerRef}
      />
      {!isReady && !mapError ? (
        <p
          className="map-loading"
          role="status"
        >
          Loading map...
        </p>
      ) : null}
      {mapError ? (
        <p
          className="map-error"
          role="alert"
        >
          {mapError}
        </p>
      ) : null}
      <div className="map-controls">
        <button
          aria-label="Zoom in"
          className="map-control-button"
          onClick={() => mapRef.current?.zoomIn()}
          type="button"
        >
          <Plus aria-hidden="true" />
        </button>
        <button
          aria-label="Zoom out"
          className="map-control-button"
          onClick={() => mapRef.current?.zoomOut()}
          type="button"
        >
          <Minus aria-hidden="true" />
        </button>
        <button
          aria-label="Recentre map"
          className="map-control-button"
          onClick={centreMap}
          type="button"
        >
          <Compass aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
