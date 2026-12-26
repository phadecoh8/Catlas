'use client';

import {
  OptionMenuSelect,
} from '@/components/ui/option-menu-select';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Clock3,
  MapPin,
  Navigation,
  RotateCcw,
  WifiOff,
} from 'lucide-react';
import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  CoordinateMapPicker,
} from '@/components/admin/coordinate-map-picker';
import {
  WEAK_GPS_ACCURACY_METRES,
  useGeolocation,
  type GeoPosition,
  type GeolocationStatus,
} from '@/hooks/use-geolocation';
import {
  useLowData,
} from '@/hooks/use-low-data';
import {
  useOffTrail,
} from '@/hooks/use-off-trail';
import {
  useOfflineLocation,
} from '@/hooks/use-offline-location';
import {
  bearingInDegrees,
  distanceInMetres,
  polylineLengthMetres,
  sortNearbyBuildings,
  type Coordinate,
} from '@/lib/geo';
import {
  fetchStudentPlaces,
} from '@/lib/student/client';
import {
  formatDistanceMetres,
  type StudentPlace,
  type StudentPlaceDetail,
} from '@/lib/student/place-data';
import {
  ArrivalMessage,
} from './arrival-message';
import {
  DistanceBadge,
} from './distance-badge';
import {
  OffTrailBanner,
} from './off-trail-banner';

const MapView = dynamic(
  () => import('@/components/map/map-view')
    .then((module) => module.MapView),
  {
    ssr: false,
    loading: () => {
      return (
        <div
          className="map-frame map-frame-loading"
          role="status"
        >
          <p className="map-loading">Loading map...</p>
        </div>
      );
    },
  },
);

export const ROUTE_FALLBACK_MESSAGE =
  'A walking route is unavailable right now, so showing straight-line '
  + 'distance and compass direction to the destination.';

export const MAX_LIVE_START_DISTANCE_METRES = 25_000;

export function isUsableLiveLocation(
  point: GeoPosition | null,
  destination: Coordinate,
): boolean {
  if (
    point === null
    || point.accuracy > WEAK_GPS_ACCURACY_METRES
  ) {
    return false;
  }

  return distanceInMetres(point, destination)
    <= MAX_LIVE_START_DISTANCE_METRES;
}

const COMPASS_POINTS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
];

type RouteStatus = 'idle' | 'loading' | 'ready' | 'fallback';

function placeCoordinate(place: {
  lat: number | null;
  lng: number | null;
}): Coordinate | null {
  if (
    place.lat === null
    || place.lng === null
    || !Number.isFinite(place.lat)
    || !Number.isFinite(place.lng)
    || place.lat < -90
    || place.lat > 90
    || place.lng < -180
    || place.lng > 180
  ) {
    return null;
  }

  return {
    lat: place.lat,
    lng: place.lng,
  };
}

function compassDirectionLabel(degrees: number): string {
  const normalized = ((degrees % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % COMPASS_POINTS.length;

  return COMPASS_POINTS[index];
}

function readRouteCoordinates(payload: unknown): Coordinate[] | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const coordinates = (payload as {
    coordinates?: unknown;
  }).coordinates;

  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    return null;
  }

  const route: Coordinate[] = [];

  for (const entry of coordinates) {
    if (!Array.isArray(entry) || entry.length < 2) {
      return null;
    }

    const lat = entry[0];
    const lng = entry[1];

    if (
      typeof lat !== 'number'
      || typeof lng !== 'number'
      || !Number.isFinite(lat)
      || !Number.isFinite(lng)
      || lat < -90
      || lat > 90
      || lng < -180
      || lng > 180
    ) {
      return null;
    }

    route.push({
      lat,
      lng,
    });
  }

  return route;
}

function locationNotice(
  status: GeolocationStatus,
): {
  title: string;
  description: string;
} | null {
  if (status === 'denied') {
    return {
      title: 'Location permission denied',
      description:
        'Allow location access in your browser to follow the live route, '
        + 'or set where you are now below.',
    };
  }

  if (status === 'timeout') {
    return {
      title: 'Location request timed out',
      description:
        'Check that location services are on and try again, or set where '
        + 'you are now below.',
    };
  }

  if (status === 'unavailable') {
    return {
      title: 'Location unavailable',
      description:
        'Your device could not find your position right now. Check that '
        + 'location services are on and try again, or set where you are now.',
    };
  }

  if (status === 'unsupported') {
    return {
      title: 'Location not supported',
      description:
        'This browser cannot share your location. Set where you are now '
        + 'to see a route from that point.',
    };
  }

  return null;
}

function MissingCoordinates({
  detail,
}: {
  detail: StudentPlaceDetail;
}) {
  return (
    <main className="app-screen navigate-screen">
      <div className="detail-page-title">
        <AppBackLink
          href={`/location/${detail.place.id}`}
          label="Back to place details"
        />
        <h1>Directions</h1>
      </div>
      <section className="location-state">
        <h2>Campus coordinates not added yet</h2>
        <p>
          This place does not have map coordinates, so directions cannot be
          drawn yet.
        </p>
        <Link
          className="outline-action"
          href={`/location/${detail.place.id}`}
        >
          BACK TO PLACE DETAILS
        </Link>
      </section>
    </main>
  );
}

function StartPointPicker({
  destination,
  selected,
  canUseDeviceLocation,
  onPick,
  onUseDeviceLocation,
}: {
  destination: Coordinate;
  selected: Coordinate | null;
  canUseDeviceLocation: boolean;
  onPick: (coordinate: Coordinate) => void;
  onUseDeviceLocation: () => void;
}) {
  const [places, setPlaces] = useState<StudentPlace[]>([]);
  const [placesError, setPlacesError] = useState(false);
  const destinationLat = destination.lat;
  const destinationLng = destination.lng;

  useEffect(() => {
    let cancelled = false;

    fetchStudentPlaces()
      .then((result) => {
        if (cancelled) {
          return;
        }

        if (result.ok) {
          setPlaces(result.places);
          return;
        }

        setPlacesError(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const nearbyChoices = useMemo(() => {
    return sortNearbyBuildings(
      {
        lat: destinationLat,
        lng: destinationLng,
      },
      places,
    );
  }, [
    destinationLat,
    destinationLng,
    places,
  ]);

  const selectedId = selected
    ? nearbyChoices.find((place) => {
      return place.lat === selected.lat
        && place.lng === selected.lng;
    })?.id ?? ''
    : '';

  return (
    <section
      aria-labelledby="where-are-you-heading"
      className="map-location-panel"
    >
      <h2 id="where-are-you-heading">Where are you now?</h2>
      <p>
        Choose a nearby campus place or tap your position on the map to set
        the starting point.
      </p>
      {nearbyChoices.length > 0 ? (
        <label className="map-start-field">
          <span>Nearby campus places</span>
          <OptionMenuSelect
            className="map-start-select"
            onChange={(event) => {
              const chosen = nearbyChoices.find((place) => {
                return place.id === event.target.value;
              });

              if (
                chosen
                && chosen.lat !== null
                && chosen.lng !== null
              ) {
                onPick({
                  lat: chosen.lat,
                  lng: chosen.lng,
                });
              }
            }}
            value={selectedId}
          >
            <option value="">Choose a campus place</option>
            {nearbyChoices.map((place) => {
              return (
                <option
                  key={place.id}
                  value={place.id}
                >
                  {place.name} (
                  {formatDistanceMetres(place.distanceMetres)} away)
                </option>
              );
            })}
          </OptionMenuSelect>
        </label>
      ) : null}
      {placesError ? (
        <p className="map-hint">
          Campus places could not be loaded. You can still tap the map below.
        </p>
      ) : null}
      <CoordinateMapPicker
        center={selected ?? destination}
        description="Tap the map to place your starting point."
        hideLabel="Hide map"
        lat={selected?.lat ?? null}
        lng={selected?.lng ?? null}
        onPick={onPick}
        showLabel="Pick where you are on the map"
      />
      {selected && canUseDeviceLocation ? (
        <button
          className="outline-action"
          onClick={onUseDeviceLocation}
          type="button"
        >
          <RotateCcw aria-hidden="true" />
          USE DEVICE LOCATION
        </button>
      ) : null}
    </section>
  );
}

function MapBottomSheet({
  detail,
  distanceMetres,
  distanceMode,
}: {
  detail: StudentPlaceDetail;
  distanceMetres: number | null;
  distanceMode: 'route' | 'straight';
}) {
  const {
    place,
    building,
  } = detail;
  const buildingName = building.name || place.buildingName || place.name;
  const openingHours = place.openingHours.trim()
    || building.openingHours.trim();

  return (
    <section
      aria-label="Destination details"
      className="map-bottom-sheet"
    >
      <span
        aria-hidden="true"
        className="map-sheet-handle"
      />
      <div className="map-sheet-heading">
        <div>
          <h2>{buildingName}</h2>
          {place.kind === 'location' && place.name !== buildingName ? (
            <p className="map-sheet-place">{place.name}</p>
          ) : null}
        </div>
        {distanceMetres !== null ? (
          <DistanceBadge
            distanceMetres={distanceMetres}
            mode={distanceMode}
          />
        ) : null}
      </div>
      {openingHours ? (
        <p className="map-sheet-hours">
          <Clock3 aria-hidden="true" />
          <span>{openingHours}</span>
        </p>
      ) : null}
      <Link
        className="primary-action"
        href={`/location/${place.id}`}
      >
        Go to Details
      </Link>
    </section>
  );
}

export function NavigateScreen({
  detail,
}: {
  detail: StudentPlaceDetail;
}) {
  const {
    detail: activeDetail,
    isOffline,
    isUsingSavedData,
  } = useOfflineLocation(detail.place.id, detail);
  const loadedDetail = activeDetail ?? detail;
  const destination = placeCoordinate(loadedDetail.place);

  if (!destination) {
    return <MissingCoordinates detail={loadedDetail} />;
  }

  return (
    <NavigateExperience
      destination={destination}
      detail={loadedDetail}
      isOffline={isOffline}
      isUsingSavedData={isUsingSavedData}
    />
  );
}

function NavigateExperience({
  detail,
  destination,
  isOffline,
  isUsingSavedData,
}: {
  detail: StudentPlaceDetail;
  destination: Coordinate;
  isOffline: boolean;
  isUsingSavedData: boolean;
}) {
  const {
    place,
    building,
    locations,
    indoorPlaces,
  } = detail;
  const {
    lowData,
  } = useLowData();
  const [isClientReady, setIsClientReady] = useState(false);
  const [mapUnlocked, setMapUnlocked] = useState(false);
  const [manualStart, setManualStart] = useState<Coordinate | null>(null);
  const [isStartPickerOpen, setIsStartPickerOpen] = useState(false);
  const [route, setRoute] = useState<Coordinate[] | null>(null);
  const [routeStatus, setRouteStatus] = useState<RouteStatus>('idle');
  const [routeMessage, setRouteMessage] = useState('');
  const requestIdRef = useRef(0);
  const routeStartedRef = useRef(false);

  useEffect(() => {
    setIsClientReady(true);
  }, []);

  const mapActive = isClientReady && (!lowData || mapUnlocked);
  const geo = useGeolocation(mapActive);
  const devicePoint = geo.status === 'ready' ? geo.point : null;
  const isDevicePointFar = devicePoint !== null
    && distanceInMetres(devicePoint, destination)
      > MAX_LIVE_START_DISTANCE_METRES;
  const isDeviceLocationUsable = devicePoint !== null
    && !geo.isWeak
    && isUsableLiveLocation(devicePoint, destination);
  const startCoordinate = manualStart
    ?? (isDeviceLocationUsable ? devicePoint : null);
  const livePoint = manualStart
    ? null
    : (isDeviceLocationUsable ? devicePoint : null);
  const startLat = startCoordinate?.lat ?? null;
  const startLng = startCoordinate?.lng ?? null;
  const destinationLat = destination.lat;
  const destinationLng = destination.lng;

  async function requestWalkingRoute(
    origin: Coordinate,
    target: Coordinate,
  ): Promise<boolean> {
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;

    setRouteStatus('loading');
    setRouteMessage('');

    try {
      const response = await fetch('/api/route', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          origin,
          destination: target,
        }),
        cache: 'no-store',
      });
      let payload: unknown = null;

      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok) {
        throw new Error('ROUTE_UNAVAILABLE');
      }

      const coordinates = readRouteCoordinates(payload);

      if (!coordinates) {
        throw new Error('ROUTE_INVALID');
      }

      if (requestId !== requestIdRef.current) {
        return false;
      }

      setRoute(coordinates);
      setRouteStatus('ready');
      setRouteMessage('');
      return true;
    } catch {
      if (requestId !== requestIdRef.current) {
        return false;
      }

      setRoute(null);
      setRouteStatus('fallback');
      setRouteMessage(ROUTE_FALLBACK_MESSAGE);
      return false;
    }
  }

  useEffect(() => {
    if (routeStartedRef.current) {
      return;
    }

    if (!mapActive || startLat === null || startLng === null) {
      return;
    }

    routeStartedRef.current = true;
    void requestWalkingRoute(
      {
        lat: startLat,
        lng: startLng,
      },
      {
        lat: destinationLat,
        lng: destinationLng,
      },
    );
  }, [
    destinationLat,
    destinationLng,
    mapActive,
    startLat,
    startLng,
  ]);

  const offTrail = useOffTrail({
    point: livePoint,
    route: routeStatus === 'ready' ? route : null,
    destination,
    onReroute: async () => {
      const origin = manualStart ?? geo.point;

      if (!origin) {
        return;
      }

      await requestWalkingRoute(origin, destination);
    },
  });

  function handlePickStart(coordinate: Coordinate) {
    setManualStart(coordinate);
    setIsStartPickerOpen(false);
    routeStartedRef.current = true;
    void requestWalkingRoute(coordinate, destination);
  }

  function handleUseDeviceLocation() {
    setManualStart(null);
    setIsStartPickerOpen(false);
    routeStartedRef.current = false;
    setRoute(null);
    setRouteStatus('idle');
    setRouteMessage('');
  }

  const routeDistanceMetres = route && route.length > 1
    ? polylineLengthMetres(route)
    : null;
  const straightDistanceMetres = startCoordinate
    ? distanceInMetres(startCoordinate, destination)
    : null;
  const displayDistanceMetres = routeDistanceMetres
    ?? straightDistanceMetres;
  const distanceMode: 'route' | 'straight' =
    routeDistanceMetres !== null ? 'route' : 'straight';
  const compassDirection = startCoordinate
    ? compassDirectionLabel(
      bearingInDegrees(startCoordinate, destination),
    )
    : '';
  const needsManualStart = mapActive
    && manualStart === null
    && (
      geo.status === 'denied'
      || geo.status === 'timeout'
      || geo.status === 'unavailable'
      || geo.status === 'unsupported'
      || (
        geo.status === 'ready'
        && devicePoint !== null
        && !isDeviceLocationUsable
      )
    );
  const baseNotice = mapActive ? locationNotice(geo.status) : null;
  const notice = baseNotice ?? (
    needsManualStart
      ? {
        title: isDevicePointFar
          ? 'Device location is not near campus'
          : 'Device location is approximate',
        description: isDevicePointFar
          ? 'Your browser reported a position far from this destination, '
            + 'so it was not used as your walking start. Set where you are '
            + 'now below, or try location again.'
          : 'Your browser location is not accurate enough to start walking '
            + 'directions. Set where you are now below, or try location '
            + 'again.',
      }
      : null
  );
  const showStartPicker = mapActive && isStartPickerOpen;
  const visibleRoute = routeStatus === 'fallback' ? null : route;

  useEffect(() => {
    if (needsManualStart) {
      setIsStartPickerOpen(true);
      return;
    }

    if (manualStart === null && isDeviceLocationUsable) {
      setIsStartPickerOpen(false);
    }
  }, [
    isDeviceLocationUsable,
    manualStart,
    needsManualStart,
  ]);

  return (
    <main
      className={
        'app-screen navigate-screen'
        + (lowData ? ' low-data-mode' : '')
      }
    >
      <div className="detail-page-title">
        <AppBackLink
          href={`/location/${place.id}`}
          label="Back to place details"
        />
        <h1>Directions</h1>
      </div>

      {isOffline || isUsingSavedData ? (
        <p
          className="map-offline-note"
          role="status"
        >
          <WifiOff aria-hidden="true" />
          {isOffline
            ? 'You are offline. Using saved place details and device GPS.'
            : 'Using place details saved on this device.'}
        </p>
      ) : null}

      {!isClientReady || !mapActive ? (
        <section className="map-paused-card">
          <WifiOff aria-hidden="true" />
          <h2>
            {!isClientReady
              ? 'Preparing map...'
              : 'Map paused to save data'}
          </h2>
          <p>
            {!isClientReady
              ? 'Your directions will appear in a moment.'
              : 'Low data mode is on. Load the map only when you are '
                + 'ready to follow the route.'}
          </p>
          {isClientReady ? (
            <button
              className="primary-action"
              onClick={() => setMapUnlocked(true)}
              type="button"
            >
              LOAD MAP
            </button>
          ) : null}
        </section>
      ) : (
        <>
          <MapView
            destination={destination}
            destinationLabel={place.name}
            origin={startCoordinate}
            originAccuracy={
              !manualStart && isDeviceLocationUsable
                ? devicePoint?.accuracy ?? null
                : null
            }
            route={visibleRoute}
          />
          <button
            aria-expanded={isStartPickerOpen}
            className="outline-action map-start-toggle"
            onClick={() => setIsStartPickerOpen((current) => !current)}
            type="button"
          >
            <MapPin aria-hidden="true" />
            {isStartPickerOpen
              ? 'HIDE START OPTIONS'
              : manualStart !== null || isDeviceLocationUsable
                ? 'CHANGE START'
                : 'SET START'}
          </button>
          <OffTrailBanner
            isOffTrail={offTrail.isOffTrail}
            isRerouting={offTrail.isRerouting}
            isWeakGps={geo.isWeak && Boolean(livePoint)}
            needsManualReroute={offTrail.needsManualReroute}
            onReroute={() => {
              void offTrail.rerouteNow();
            }}
          />
        </>
      )}

      {mapActive && routeStatus === 'loading' && !route ? (
        <p
          className="map-route-status"
          role="status"
        >
          Finding a walking route...
        </p>
      ) : null}

      {mapActive && routeStatus === 'fallback' ? (
        <section
          className="map-route-fallback"
          role="status"
        >
          <Navigation aria-hidden="true" />
          <div>
            <p>{routeMessage || ROUTE_FALLBACK_MESSAGE}</p>
            {compassDirection ? (
              <p>Destination is {compassDirection} of you.</p>
            ) : null}
          </div>
        </section>
      ) : null}

      {mapActive && geo.status === 'requesting' ? (
        <p
          className="map-route-status"
          role="status"
        >
          Getting your location...
        </p>
      ) : null}

      {notice ? (
        <section
          className="map-location-panel"
          role="status"
        >
          <h2>{notice.title}</h2>
          <p>{notice.description}</p>
          {geo.status !== 'unsupported' ? (
            <button
              className="outline-action"
              onClick={geo.retry}
              type="button"
            >
              <RotateCcw aria-hidden="true" />
              TRY LOCATION AGAIN
            </button>
          ) : null}
        </section>
      ) : null}

      {showStartPicker ? (
        <StartPointPicker
          canUseDeviceLocation={isDeviceLocationUsable}
          destination={destination}
          onPick={handlePickStart}
          onUseDeviceLocation={handleUseDeviceLocation}
          selected={manualStart}
        />
      ) : null}

      {offTrail.hasArrived ? (
        <ArrivalMessage
          buildingName={building.name}
          indoorPlaces={indoorPlaces}
          locations={locations}
        />
      ) : null}

      <MapBottomSheet
        detail={detail}
        distanceMetres={displayDistanceMetres}
        distanceMode={distanceMode}
      />
    </main>
  );
}
