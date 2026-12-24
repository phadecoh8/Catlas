'use client';

import {
  useCallback,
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
} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CAMPUS_REFERENCE_COORDINATE,
  OSM_ATTRIBUTION,
  getOsmTileUrl,
} from '@/lib/osm-map';
import {
  buildCampusFitCoordinates,
  getCampusMapInitialCenter,
  isUserNearCampus,
  type CampusPin,
} from '@/lib/student/campus-map';
import type {
  Coordinate,
} from '@/lib/geo';
import {
  createCampusPin,
} from './campus-pin';

type LeafletModule = typeof import('leaflet');

type CampusMapViewProps = {
  pins: readonly CampusPin[];
  selectedPinId?: string | null;
  onSelectPin?: (placeId: string) => void;
  userLocation?: Coordinate | null;
  userAccuracy?: number | null;
};

function resolveLeaflet(loaded: LeafletModule): LeafletModule {
  const maybeWrapped = loaded as LeafletModule & {
    default?: LeafletModule;
  };

  return maybeWrapped.default ?? loaded;
}

export function CampusMapView({
  pins,
  selectedPinId = null,
  onSelectPin,
  userLocation = null,
  userAccuracy = null,
}: CampusMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const markersRef = useRef<Map<string, Marker>>(new Map());
  const userMarkerRef = useRef<CircleMarker | null>(null);
  const accuracyCircleRef = useRef<Circle | null>(null);
  const onSelectRef = useRef<((placeId: string) => void) | undefined>(
    onSelectPin,
  );
  const pinsRef = useRef<readonly CampusPin[]>(pins);
  const userLocationRef = useRef<Coordinate | null>(userLocation);
  const hasFramedPinsRef = useRef(false);
  const hasFramedUserRef = useRef(false);
  const [isReady, setIsReady] = useState(false);
  const [mapError, setMapError] = useState('');

  onSelectRef.current = onSelectPin;
  pinsRef.current = pins;
  userLocationRef.current = userLocation;

  const frameMap = useCallback(() => {
    const map = mapRef.current;
    const leaflet = leafletRef.current;

    if (!map || !leaflet) {
      return;
    }

    const coordinates = buildCampusFitCoordinates(
      pinsRef.current,
      userLocationRef.current,
    );

    if (coordinates.length === 0) {
      map.setView(
        [
          CAMPUS_REFERENCE_COORDINATE.lat,
          CAMPUS_REFERENCE_COORDINATE.lng,
        ],
        15,
      );
      return;
    }

    if (coordinates.length === 1) {
      map.setView(
        [
          coordinates[0].lat,
          coordinates[0].lng,
        ],
        17,
      );
      return;
    }

    const points: Array<[number, number]> = coordinates.map((coordinate) => {
      return [
        coordinate.lat,
        coordinate.lng,
      ];
    });

    map.fitBounds(leaflet.latLngBounds(points), {
      padding: [
        44,
        44,
      ],
      maxZoom: 17,
    });
  }, []);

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

        const initialCenter = getCampusMapInitialCenter(pinsRef.current);

        map = leaflet
          .map(containerRef.current, {
            zoomControl: false,
          })
          .setView(
            [
              initialCenter.lat,
              initialCenter.lng,
            ],
            15,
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
      markersRef.current.clear();
      mapRef.current = null;
      leafletRef.current = null;
      userMarkerRef.current = null;
      accuracyCircleRef.current = null;
      hasFramedPinsRef.current = false;
      hasFramedUserRef.current = false;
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

    for (const marker of markersRef.current.values()) {
      marker.remove();
    }

    markersRef.current.clear();

    for (const pin of pins) {
      const selected = selectedPinId !== null
        && pin.placeIds.includes(selectedPinId);
      const icon = createCampusPin(leaflet, {
        label: pin.name,
        names: pin.names,
        kind: pin.kind,
        selected,
      });
      const marker = leaflet
        .marker(
          [
            pin.coordinate.lat,
            pin.coordinate.lng,
          ],
          {
            icon,
            keyboard: false,
            title: pin.names.join(', '),
          },
        )
        .addTo(map);

      marker.on('click', () => {
        onSelectRef.current?.(pin.placeId);
      });
      markersRef.current.set(pin.id, marker);
    }
  }, [
    isReady,
    pins,
    selectedPinId,
  ]);

  useEffect(() => {
    if (!isReady || hasFramedPinsRef.current || pins.length === 0) {
      return;
    }

    hasFramedPinsRef.current = true;
    frameMap();
  }, [
    frameMap,
    isReady,
    pins,
  ]);

  const userLat = userLocation?.lat ?? null;
  const userLng = userLocation?.lng ?? null;

  useEffect(() => {
    if (!isReady) {
      return;
    }

    const leaflet = leafletRef.current;
    const map = mapRef.current;

    if (!leaflet || !map) {
      return;
    }

    if (userLat === null || userLng === null) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      accuracyCircleRef.current?.remove();
      accuracyCircleRef.current = null;
      hasFramedUserRef.current = false;
      return;
    }

    const latLng: [number, number] = [
      userLat,
      userLng,
    ];

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng(latLng);
    } else {
      userMarkerRef.current = leaflet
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

    const accuracy = userAccuracy ?? 0;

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

    const currentLocation = {
      lat: userLat,
      lng: userLng,
    };

    if (!hasFramedUserRef.current) {
      if (isUserNearCampus(currentLocation, pinsRef.current)) {
        hasFramedUserRef.current = true;
        frameMap();
      }
    }
  }, [
    frameMap,
    isReady,
    userAccuracy,
    userLat,
    userLng,
  ]);

  return (
    <div className="map-frame campus-map-frame">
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
          onClick={frameMap}
          type="button"
        >
          <Compass aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
