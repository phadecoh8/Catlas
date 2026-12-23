'use client';

import {
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  LocateFixed,
  MapPin,
} from 'lucide-react';
import type {
  CircleMarker,
  Map as LeafletMap,
} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  DEFAULT_COORDINATE_MAP_VIEW,
  OSM_ATTRIBUTION,
  getOsmTileUrl,
  roundCoordinate,
} from '@/lib/osm-map';

type LeafletModule = typeof import('leaflet');

type Coordinate = {
  lat: number;
  lng: number;
};

type CoordinateMapPickerProps = {
  lat: number | null;
  lng: number | null;
  onPick: (coordinate: Coordinate) => void;
  showLabel?: string;
  hideLabel?: string;
  description?: string;
  center?: Coordinate | null;
};

const DEFAULT_DESCRIPTION =
  'Click the map to place the pin and fill in latitude and longitude.';

function validCoordinate(
  lat: number | null,
  lng: number | null,
): Coordinate | null {
  if (
    lat === null
    || lng === null
    || !Number.isFinite(lat)
    || !Number.isFinite(lng)
    || lat < -90
    || lat > 90
    || lng < -180
    || lng > 180
  ) {
    return null;
  }

  return {
    lat,
    lng,
  };
}

function resolveLeaflet(loaded: LeafletModule): LeafletModule {
  const maybeWrapped = loaded as LeafletModule & {
    default?: LeafletModule;
  };

  return maybeWrapped.default ?? loaded;
}

function validCenter(center: Coordinate | null | undefined): Coordinate | null {
  if (!center) {
    return null;
  }

  return validCoordinate(center.lat, center.lng);
}

export function CoordinateMapPicker({
  lat,
  lng,
  onPick,
  showLabel = 'Pick on map',
  hideLabel = 'Hide map',
  description = DEFAULT_DESCRIPTION,
  center = null,
}: CoordinateMapPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [mapError, setMapError] = useState('');
  const [geoMessage, setGeoMessage] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<CircleMarker | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const onPickRef = useRef(onPick);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  function placeMarker(coordinate: Coordinate) {
    const leaflet = leafletRef.current;
    const map = mapRef.current;

    if (!leaflet || !map) {
      return;
    }

    const existing = markerRef.current;

    if (existing) {
      existing.setLatLng([
        coordinate.lat,
        coordinate.lng,
      ]);
      return;
    }

    markerRef.current = leaflet
      .circleMarker(
        [
          coordinate.lat,
          coordinate.lng,
        ],
        {
          radius: 8,
          color: '#ffffff',
          weight: 2,
          fillColor: '#1d4ed8',
          fillOpacity: 1,
        },
      )
      .addTo(map);
  }

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let cancelled = false;
    let map: LeafletMap | null = null;

    async function start() {
      setIsLoading(true);
      setMapError('');

      try {
        const loaded = await import('leaflet');
        const leaflet = resolveLeaflet(loaded);

        if (cancelled || !containerRef.current) {
          return;
        }

        const initial = validCoordinate(lat, lng);
        const focus = initial ?? validCenter(center);

        leafletRef.current = leaflet;
        map = leaflet
          .map(containerRef.current, {
            zoomControl: true,
          })
          .setView(
            focus
              ? [
                focus.lat,
                focus.lng,
              ]
              : [
                DEFAULT_COORDINATE_MAP_VIEW.lat,
                DEFAULT_COORDINATE_MAP_VIEW.lng,
              ],
            focus
              ? 17
              : DEFAULT_COORDINATE_MAP_VIEW.zoom,
          );
        mapRef.current = map;

        leaflet
          .tileLayer(getOsmTileUrl(), {
            maxZoom: 19,
            attribution: OSM_ATTRIBUTION,
          })
          .addTo(map);

        if (initial) {
          placeMarker(initial);
        }

        map.on('click', (event: import('leaflet').LeafletMouseEvent) => {
          const picked = {
            lat: roundCoordinate(event.latlng.lat),
            lng: roundCoordinate(event.latlng.lng),
          };

          placeMarker(picked);
          onPickRef.current(picked);
        });
      } catch {
        if (!cancelled) {
          setMapError(
            'We could not load the map. Check your connection and try again.',
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void start();

    return () => {
      cancelled = true;
      mapRef.current = null;
      markerRef.current = null;
      leafletRef.current = null;
      map?.remove();
      map = null;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || isLoading) {
      return;
    }

    const coordinate = validCoordinate(lat, lng);

    if (coordinate) {
      placeMarker(coordinate);
    }
  }, [
    isLoading,
    isOpen,
    lat,
    lng,
  ]);

  function handleUseMyLocation() {
    setGeoMessage('');

    if (
      typeof navigator === 'undefined'
      || !navigator.geolocation
    ) {
      setGeoMessage('This browser cannot share your location.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const picked = {
          lat: roundCoordinate(position.coords.latitude),
          lng: roundCoordinate(position.coords.longitude),
        };

        placeMarker(picked);

        const map = mapRef.current;

        if (map) {
          map.setView(
            [
              picked.lat,
              picked.lng,
            ],
            Math.max(map.getZoom(), 17),
          );
        }

        onPickRef.current(picked);
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setGeoMessage('Location permission was denied.');
          return;
        }

        setGeoMessage('Your location is unavailable right now.');
      },
      {
        enableHighAccuracy: true,
        maximumAge: 60_000,
        timeout: 12_000,
      },
    );
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
          onClick={() => setIsOpen((current) => !current)}
          type="button"
        >
          <MapPin aria-hidden="true" className="h-4 w-4" />
          {isOpen ? hideLabel : showLabel}
        </button>
        {isOpen ? (
          <button
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-semibold hover:bg-[var(--color-bg)]"
            onClick={handleUseMyLocation}
            type="button"
          >
            <LocateFixed aria-hidden="true" className="h-4 w-4" />
            Use my location
          </button>
        ) : null}
      </div>

      {isOpen ? (
        <div className="grid gap-2">
          <p className="text-xs text-[var(--color-muted)]">
            {description}
          </p>
          {isLoading ? (
            <p
              className="text-xs text-[var(--color-muted)]"
              role="status"
            >
              Loading map...
            </p>
          ) : null}
          {mapError ? (
            <p
              className="text-sm text-[var(--color-error-text)]"
              role="alert"
            >
              {mapError}
            </p>
          ) : null}
          {geoMessage ? (
            <p
              className="text-sm text-[var(--color-error-text)]"
              role="alert"
            >
              {geoMessage}
            </p>
          ) : null}
          <div
            className="h-72 w-full overflow-hidden rounded-lg border border-[var(--color-border)]"
            ref={containerRef}
          />
        </div>
      ) : null}
    </div>
  );
}
