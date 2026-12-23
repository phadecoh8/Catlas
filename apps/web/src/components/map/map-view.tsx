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
  CircleMarker,
  Map as LeafletMap,
  Marker,
  Polyline,
} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type {
  Coordinate,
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
  destination: Coordinate;
  destinationLabel: string;
  route: readonly Coordinate[] | null;
};

function resolveLeaflet(loaded: LeafletModule): LeafletModule {
  const maybeWrapped = loaded as LeafletModule & {
    default?: LeafletModule;
  };

  return maybeWrapped.default ?? loaded;
}

export function MapView({
  origin,
  destination,
  destinationLabel,
  route,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const originMarkerRef = useRef<CircleMarker | null>(null);
  const destinationMarkerRef = useRef<Marker | null>(null);
  const routeLineRef = useRef<Polyline | null>(null);
  const hasCentredOnOriginRef = useRef(false);
  const hasFittedRouteRef = useRef(false);
  const [isReady, setIsReady] = useState(false);
  const [mapError, setMapError] = useState('');

  const initialOriginRef = useRef(origin);
  const initialDestinationRef = useRef(destination);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;

    async function start() {
      try {
        const loaded = await import('leaflet');
        const leaflet = resolveLeaflet(loaded);

        if (cancelled || !containerRef.current) {
          return;
        }

        const center = initialOriginRef.current
          ?? initialDestinationRef.current;

        map = leaflet
          .map(containerRef.current, {
            zoomControl: false,
          })
          .setView(
            [
              center.lat,
              center.lng,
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

        if (initialOriginRef.current) {
          hasCentredOnOriginRef.current = true;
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
      mapRef.current = null;
      leafletRef.current = null;
      originMarkerRef.current = null;
      destinationMarkerRef.current = null;
      routeLineRef.current = null;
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
      return;
    }

    if (originMarkerRef.current) {
      originMarkerRef.current.setLatLng([
        originLat,
        originLng,
      ]);
    } else {
      originMarkerRef.current = leaflet
        .circleMarker(
          [
            originLat,
            originLng,
          ],
          {
            radius: 7,
            color: '#ffffff',
            weight: 2,
            fillColor: '#1d4ed8',
            fillOpacity: 1,
          },
        )
        .addTo(map);
    }

    if (!hasCentredOnOriginRef.current) {
      hasCentredOnOriginRef.current = true;
      map.setView(
        [
          originLat,
          originLng,
        ],
        16,
      );
    }
  }, [
    isReady,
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

    if (!hasFittedRouteRef.current) {
      hasFittedRouteRef.current = true;
      map.fitBounds(trail.getBounds(), {
        padding: [
          28,
          28,
        ],
      });
    }
  }, [
    isReady,
    route,
  ]);

  function centreMap() {
    const map = mapRef.current;

    if (!map) {
      return;
    }

    const trail = routeLineRef.current;

    if (trail) {
      map.fitBounds(trail.getBounds(), {
        padding: [
          28,
          28,
        ],
      });
      return;
    }

    if (originLat !== null && originLng !== null) {
      map.setView(
        [
          originLat,
          originLng,
        ],
        Math.max(map.getZoom(), 16),
      );
      return;
    }

    map.setView(
      [
        destination.lat,
        destination.lng,
      ],
      16,
    );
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
