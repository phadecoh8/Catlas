'use client';

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ChevronRight,
  Clock3,
  Users,
  X,
} from 'lucide-react';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  ThemeToggle,
} from '@/components/layout/theme-toggle';
import {
  placeIconFor,
} from '@/components/location/place-icon';
import {
  CampusLocationStatus,
} from '@/components/map/campus-location-status';
import {
  useGeolocation,
} from '@/hooks/use-geolocation';
import {
  useLowData,
} from '@/hooks/use-low-data';
import {
  addGuestRecentSearch,
  readGuestRecentSearches,
  writeGuestRecentSearches,
} from '@/lib/guest/recent-searches';
import {
  buildCampusPins,
} from '@/lib/student/campus-map';
import {
  fetchGuestPlaces,
} from '@/lib/student/client';
import {
  filterStudentPlaces,
  placeDetails,
  type StudentPlace,
} from '@/lib/student/place-data';

const CampusMapView = dynamic(
  () => import('@/components/map/campus-map-view')
    .then((module) => module.CampusMapView),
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

function GuestHeader() {
  return (
    <header className="guest-header">
      <Link
        aria-label="Catlas home"
        className="app-brand"
        href="/"
      >
        <CatlasLogo className="app-brand-logo" />
        <span>Catlas</span>
      </Link>
      <nav
        aria-label="Guest navigation"
        className="guest-header-actions"
      >
        <span className="guest-badge">Guest</span>
        <ThemeToggle />
        <Link className="guest-sign-in" href="/login">
          Sign in
        </Link>
      </nav>
    </header>
  );
}

function GuestPlaceDetails({
  place,
  lowData,
  onClose,
}: {
  place: StudentPlace;
  lowData: boolean;
  onClose: () => void;
}) {
  return (
    <section
      aria-label="Visitor place details"
      className="guest-place-details"
    >
      {place.photoUrl && !lowData ? (
        <img
          alt={`Photo of ${place.name}`}
          className="guest-place-photo"
          src={place.photoUrl}
        />
      ) : null}
      <div className="guest-place-details-heading">
        <div>
          <h2>{place.name}</h2>
          <p>{placeDetails(place)}</p>
        </div>
        <button
          aria-label="Close place details"
          className="guest-place-close"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden="true" />
        </button>
      </div>
      <div className="guest-place-meta">
        {place.openingHours ? (
          <span className="detail-pill">
            <Clock3 aria-hidden="true" />
            {place.openingHours}
          </span>
        ) : null}
        <span className="detail-pill">
          <Users aria-hidden="true" />
          Visitor accessible
        </span>
      </div>
      {place.description ? (
        <p className="guest-place-description">{place.description}</p>
      ) : null}
    </section>
  );
}

function GuestPlaceRow({
  place,
  onOpen,
}: {
  place: StudentPlace;
  onOpen: () => void;
}) {
  const {
    Icon, tone,
  } = placeIconFor(
    `${place.category} ${place.name}`,
    place.kind,
  );

  return (
    <button
      className="guest-place-row"
      onClick={onOpen}
      type="button"
    >
      <span className={`place-icon ${tone}`}>
        <Icon aria-hidden="true" />
      </span>
      <span className="place-copy">
        <span className="place-name">{place.name}</span>
        <span className="place-details">{placeDetails(place)}</span>
      </span>
      <ChevronRight aria-hidden="true" className="place-chevron" />
    </button>
  );
}

export function GuestPage({
  initialSchoolId,
}: {
  initialSchoolId: string;
}) {
  const schoolId = initialSchoolId.trim();
  const [places, setPlaces] = useState<StudentPlace[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    schoolId ? 'loading' : 'ready',
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [isClientReady, setIsClientReady] = useState(false);
  const [mapUnlocked, setMapUnlocked] = useState(false);
  const {
    lowData,
  } = useLowData();

  useEffect(() => {
    setIsClientReady(true);
  }, []);

  useEffect(() => {
    setRecent(readGuestRecentSearches());
  }, []);

  useEffect(() => {
    if (!schoolId) {
      setPlaces([]);
      setStatus('ready');
      return;
    }

    let cancelled = false;

    setStatus('loading');
    setErrorMessage('');

    fetchGuestPlaces(schoolId)
      .then((result) => {
        if (cancelled) {
          return;
        }

        if (result.ok) {
          setPlaces(result.places);
          setStatus('ready');
          return;
        }

        setErrorMessage(result.message);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [
    reloadToken,
    schoolId,
  ]);

  const pins = useMemo(() => {
    return buildCampusPins(places);
  }, [places]);
  const results = useMemo(() => {
    return filterStudentPlaces(places, query, 'All');
  }, [
    places,
    query,
  ]);
  const selectedPlace = selectedPlaceId
    ? places.find((place) => {
      return place.id === selectedPlaceId;
    }) ?? null
    : null;
  const mapActive = isClientReady
    && Boolean(schoolId)
    && status === 'ready'
    && pins.length > 0
    && (!lowData || mapUnlocked);
  const geo = useGeolocation(mapActive);
  const userLocation = geo.status === 'ready' ? geo.point : null;
  const userAccuracy = userLocation?.accuracy ?? null;
  const trimmedQuery = query.trim();

  function rememberSearch(term: string) {
    setRecent((current) => {
      const next = addGuestRecentSearch(current, term);

      writeGuestRecentSearches(next);
      return next;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (trimmedQuery) {
      rememberSearch(trimmedQuery);
    }
  }

  function handleSelectRecent(term: string) {
    setQuery(term);
    setSelectedPlaceId(null);
    rememberSearch(term);
  }

  function handleOpenPlace(place: StudentPlace) {
    setSelectedPlaceId(place.id);

    if (trimmedQuery) {
      rememberSearch(trimmedQuery);
    }
  }

  function handleClearRecent() {
    setRecent([]);
    writeGuestRecentSearches([]);
  }

  function handleRetry() {
    setReloadToken((current) => current + 1);
  }

  if (!schoolId) {
    return (
      <div className="guest-shell">
        <GuestHeader />
        <main className="guest-screen">
          <section className="guest-empty-card">
            <h1>Choose a school to continue</h1>
            <p>
              Go back to sign in and choose your school before continuing as
              a guest.
            </p>
            <Link
              className="primary-action guest-empty-action"
              href="/login"
            >
              Back to sign in
            </Link>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="guest-shell">
      <GuestHeader />
      <main className="guest-screen">
        <div className="guest-page-heading">
          <h1>Explore campus as a guest</h1>
          <p>
            Search and use the map for places this school marked as
            visitor-accessible.
          </p>
        </div>

        <form className="search-form guest-search-form" onSubmit={handleSubmit}>
          <label className="search-input-wrap">
            <span className="sr-only">Search visitor places</span>
            <input
              aria-label="Search visitor places"
              autoComplete="off"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search visitor places"
              value={query}
            />
            {query ? (
              <button
                aria-label="Clear search"
                onClick={() => setQuery('')}
                type="button"
              >
                <X aria-hidden="true" />
              </button>
            ) : null}
          </label>
        </form>

        {status === 'loading' ? (
          <p className="search-status-message">
            Loading visitor places...
          </p>
        ) : null}

        {status === 'error' ? (
          <section className="search-error-state" role="alert">
            <h2>Could not load visitor places</h2>
            <p>{errorMessage}</p>
            <button
              className="outline-action"
              onClick={handleRetry}
              type="button"
            >
              TRY AGAIN
            </button>
          </section>
        ) : null}

        {status === 'ready' && places.length === 0 ? (
          <section className="guest-empty-card">
            <h2>No visitor places yet</h2>
            <p>
              This school has not marked any places as visitor-accessible
              yet.
            </p>
          </section>
        ) : null}

        {status === 'ready' && places.length > 0 ? (
          <>
            {!trimmedQuery && recent.length > 0 ? (
              <section
                aria-labelledby="guest-recent-heading"
                className="guest-recent-section"
              >
                <div className="guest-section-heading">
                  <h2 id="guest-recent-heading">Recent searches</h2>
                  <button onClick={handleClearRecent} type="button">
                    Clear
                  </button>
                </div>
                <div className="guest-recent-list">
                  {recent.map((term) => {
                    return (
                      <button
                        className="guest-recent-row"
                        key={term}
                        onClick={() => handleSelectRecent(term)}
                        type="button"
                      >
                        <Clock3 aria-hidden="true" />
                        <span>{term}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {pins.length > 0 ? (
              <section
                aria-labelledby="guest-map-heading"
                className="guest-map-section"
              >
                <div className="guest-section-heading">
                  <h2 id="guest-map-heading">Visitor map</h2>
                  <span>Tap a pin to see details</span>
                </div>
                {!isClientReady ? (
                  <div
                    className="map-frame map-frame-loading"
                    role="status"
                  >
                    <p className="map-loading">Loading map...</p>
                  </div>
                ) : null}
                {isClientReady && !mapActive ? (
                  <section className="campus-map-gate">
                    <h2>Low data mode is on</h2>
                    <p>
                      Maps use more data, so the map only loads after you
                      tap the button.
                    </p>
                    <button
                      className="outline-action"
                      onClick={() => setMapUnlocked(true)}
                      type="button"
                    >
                      LOAD MAP
                    </button>
                  </section>
                ) : null}
                {mapActive ? (
                  <>
                    <CampusMapView
                      onSelectPin={setSelectedPlaceId}
                      pins={pins}
                      selectedPinId={selectedPlace?.id ?? null}
                      userAccuracy={userAccuracy}
                      userLocation={userLocation}
                    />
                    <CampusLocationStatus
                      isWeak={geo.isWeak}
                      onRetry={geo.retry}
                      status={geo.status}
                    />
                  </>
                ) : null}
              </section>
            ) : null}

            {selectedPlace ? (
              <GuestPlaceDetails
                lowData={lowData}
                onClose={() => setSelectedPlaceId(null)}
                place={selectedPlace}
              />
            ) : null}

            <section
              aria-labelledby="guest-places-heading"
              className="guest-places-section"
            >
              <div className="guest-section-heading">
                <h2 id="guest-places-heading">
                  {trimmedQuery ? 'Results' : 'Visitor places'}
                </h2>
                <span>
                  {results.length} {results.length === 1 ? 'PLACE' : 'PLACES'}
                </span>
              </div>
              {results.length === 0 ? (
                <div className="guest-no-results">
                  <h3>No visitor place found</h3>
                  <p>Check the spelling or try another visitor place.</p>
                </div>
              ) : (
                <div className="guest-place-list">
                  {results.map((place) => {
                    return (
                      <GuestPlaceRow
                        key={place.id}
                        onOpen={() => handleOpenPlace(place)}
                        place={place}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
