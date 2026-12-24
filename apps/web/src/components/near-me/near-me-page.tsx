'use client';

import {
  useEffect,
  useMemo,
  useState,
} from 'react';
import Link from 'next/link';
import {
  MapPin,
  Search as SearchIcon,
} from 'lucide-react';
import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  placeIconFor,
} from '@/components/location/place-icon';
import {
  sortNearbyBuildings,
  type Coordinate,
} from '@/lib/geo';
import {
  fetchStudentPlaces,
} from '@/lib/student/client';
import {
  formatDistanceMetres,
  placeDetails,
  type StudentPlace,
} from '@/lib/student/place-data';

type GeoState =
  | {
    status: 'loading';
  }
  | {
    status: 'ready';
    coordinate: Coordinate;
  }
  | {
    status: 'denied';
  }
  | {
    status: 'timeout';
  }
  | {
    status: 'unavailable';
  }
  | {
    status: 'unsupported';
  };

function LocationMessage({
  title,
  description,
  onRetry,
}: {
  title: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <section className="near-me-state">
      <span className="near-me-state-icon">
        <MapPin aria-hidden="true" />
      </span>
      <h2>{title}</h2>
      <p>{description}</p>
      {onRetry ? (
        <button
          className="outline-action"
          onClick={onRetry}
          type="button"
        >
          TRY AGAIN
        </button>
      ) : null}
      <Link className="outline-action" href="/search">
        <SearchIcon aria-hidden="true" />
        SEARCH CAMPUS PLACES
      </Link>
    </section>
  );
}

export function NearMePage() {
  const [geo, setGeo] = useState<GeoState>({
    status: 'loading',
  });
  const [geoAttempt, setGeoAttempt] = useState(0);
  const [places, setPlaces] = useState<StudentPlace[]>([]);
  const [placesStatus, setPlacesStatus] = useState<
    'loading' | 'ready' | 'error'
  >('loading');
  const [placesError, setPlacesError] = useState('');
  const [placesAttempt, setPlacesAttempt] = useState(0);

  useEffect(() => {
    if (
      typeof navigator === 'undefined'
      || !navigator.geolocation
    ) {
      setGeo({
        status: 'unsupported',
      });
      return;
    }

    let active = true;

    setGeo({
      status: 'loading',
    });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!active) {
          return;
        }

        setGeo({
          status: 'ready',
          coordinate: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          },
        });
      },
      (error) => {
        if (!active) {
          return;
        }

        if (error.code === error.PERMISSION_DENIED) {
          setGeo({
            status: 'denied',
          });
          return;
        }

        if (error.code === error.TIMEOUT) {
          setGeo({
            status: 'timeout',
          });
          return;
        }

        setGeo({
          status: 'unavailable',
        });
      },
      {
        enableHighAccuracy: true,
        maximumAge: 60_000,
        timeout: 12_000,
      },
    );

    return () => {
      active = false;
    };
  }, [geoAttempt]);

  useEffect(() => {
    let cancelled = false;

    setPlacesStatus('loading');
    setPlacesError('');

    fetchStudentPlaces()
      .then((result) => {
        if (cancelled) {
          return;
        }

        if (result.ok) {
          setPlaces(result.places);
          setPlacesStatus('ready');
          return;
        }

        setPlacesError(result.message);
        setPlacesStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [placesAttempt]);

  const buildingPlaces = useMemo(() => {
    return places.filter((place) => {
      return place.kind === 'building';
    });
  }, [places]);

  const nearby = useMemo(() => {
    if (geo.status !== 'ready') {
      return [];
    }

    return sortNearbyBuildings(
      geo.coordinate,
      buildingPlaces,
    );
  }, [
    buildingPlaces,
    geo,
  ]);

  function retryLocation() {
    setGeoAttempt((current) => current + 1);
  }

  function retryPlaces() {
    setPlacesAttempt((current) => current + 1);
  }

  return (
    <main className="app-screen information-screen near-me-screen">
      <div className="detail-page-title">
        <AppBackLink
          href="/home"
          label="Back to home"
        />
        <h1>Near me</h1>
      </div>

      <p className="near-me-intro">
        Campus buildings ordered by how close they are to your current
        location.
      </p>

      {geo.status === 'loading' ? (
        <LocationMessage
          description="Allow location access to see nearby campus buildings."
          title="Getting your location..."
        />
      ) : null}

      {geo.status === 'unsupported' ? (
        <LocationMessage
          description="This browser cannot share your location. Search campus places instead."
          title="Location not supported"
        />
      ) : null}

      {geo.status === 'denied' ? (
        <LocationMessage
          description="Location permission was denied. Allow location access in your browser to sort campus buildings by distance."
          onRetry={retryLocation}
          title="Location permission denied"
        />
      ) : null}

      {geo.status === 'timeout' ? (
        <LocationMessage
          description="Your location took too long to load. Check that location services are on and try again."
          onRetry={retryLocation}
          title="Location request timed out"
        />
      ) : null}

      {geo.status === 'unavailable' ? (
        <LocationMessage
          description="Your location is unavailable right now. Check that location services are on and try again."
          onRetry={retryLocation}
          title="Location unavailable"
        />
      ) : null}

      {geo.status === 'ready' && placesStatus === 'loading' ? (
        <p className="near-me-message">Loading campus buildings...</p>
      ) : null}

      {geo.status === 'ready' && placesStatus === 'error' ? (
        <section className="near-me-state" role="alert">
          <h2>Could not load campus buildings</h2>
          <p>{placesError}</p>
          <button
            className="outline-action"
            onClick={retryPlaces}
            type="button"
          >
            TRY AGAIN
          </button>
        </section>
      ) : null}

      {geo.status === 'ready'
        && placesStatus === 'ready'
        && buildingPlaces.length === 0 ? (
          <section className="near-me-state">
            <h2>No campus buildings yet</h2>
            <p>Your school has not added campus buildings yet.</p>
            <Link className="outline-action" href="/search">
              <SearchIcon aria-hidden="true" />
              SEARCH CAMPUS PLACES
            </Link>
          </section>
        ) : null}

      {geo.status === 'ready'
        && placesStatus === 'ready'
        && buildingPlaces.length > 0
        && nearby.length === 0 ? (
          <section className="near-me-state">
            <h2>Building coordinates not added</h2>
            <p>
              Campus buildings do not have map coordinates yet, so they
              cannot be sorted by distance.
            </p>
            <Link className="outline-action" href="/search">
              <SearchIcon aria-hidden="true" />
              SEARCH CAMPUS PLACES
            </Link>
          </section>
        ) : null}

      {geo.status === 'ready'
        && placesStatus === 'ready'
        && nearby.length > 0 ? (
          <ol aria-label="Nearby buildings" className="nearby-list">
            {nearby.map((building) => {
              const {
                Icon, tone,
              } = placeIconFor('Building', 'building');

              return (
                <li key={building.id}>
                  <Link
                    className="nearby-row"
                    href={`/location/${building.id}`}
                  >
                    <span className={`place-icon ${tone}`}>
                      <Icon aria-hidden="true" />
                    </span>
                    <span className="place-copy">
                      <strong>{building.name}</strong>
                      <span>
                        {building.description || placeDetails(building)}
                      </span>
                    </span>
                    <span className="nearby-distance">
                      {formatDistanceMetres(building.distanceMetres)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : null}
    </main>
  );
}
