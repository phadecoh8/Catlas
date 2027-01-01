'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Building2,
  ChevronRight,
  Clock3,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  AuthSelectField,
} from '@/components/auth/auth-select-field';
import {
  appErrorClass,
} from '@/components/auth/auth-field-styles';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  ThemeToggle,
} from '@/components/layout/theme-toggle';
import {
  ImageWithSkeleton,
} from '@/components/ui/image-with-skeleton';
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
  useSchoolOptions,
} from '@/hooks/use-school-options';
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
          className="grid h-[clamp(340px,52svh,520px)] min-h-9xl place-items-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
          role="status"
        >
          <p className="text-sm text-[var(--color-muted)]">
            Loading map...
          </p>
        </div>
      );
    },
  },
);

const outlineButtonClass = [
  'inline-flex',
  'min-h-6xl',
  'items-center',
  'justify-center',
  'gap-md',
  'rounded-xl',
  'border',
  'border-[var(--color-border)]',
  'bg-transparent',
  'px-lg',
  'text-xs',
  'font-bold',
  'tracking-caps',
  'text-[var(--color-primary)]',
  'transition',
  'hover:border-[var(--color-primary)]',
  'focus-visible:outline-none',
  'focus-visible:ring-2',
  'focus-visible:ring-[var(--color-primary)]/40',
].join(' ');

const cardClass = 'grid gap-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-lg';
const mutedTextClass = 'text-xs leading-relaxed text-[var(--color-muted)]';
const sectionHeadingRowClass = 'flex items-center justify-between gap-md';
const sectionTitleClass = 'text-base font-bold text-[var(--color-text)]';

function GuestHeader() {
  return (
    <header className="guest-header flex items-center justify-between gap-md border-b border-[var(--color-border)] bg-[var(--color-bg)] px-lg py-md">
      <Link
        aria-label="Catlas home"
        className="guest-header-brand inline-flex items-center gap-sm text-xl font-bold text-[var(--color-text)]"
        href="/"
      >
        <span className="block size-5xl shrink-0 overflow-hidden rounded-lg">
          <CatlasLogo />
        </span>
        <span className="guest-brand-name">Catlas</span>
      </Link>
      <nav
        aria-label="Guest navigation"
        className="flex items-center gap-sm"
      >
        <span className="guest-status rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-md py-2xs text-tiny font-semibold uppercase tracking-caps text-[var(--color-muted)]">
          Guest
        </span>
        <ThemeToggle />
        <Link
          className="inline-flex min-h-5xl items-center whitespace-nowrap rounded-full border border-[var(--color-border)] bg-[var(--color-primary)] px-sm text-tiny font-bold text-white transition hover:bg-[var(--color-primary-hover)] sm:px-md"
          href="/login"
        >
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
      className={cardClass}
    >
      {place.photoUrl && !lowData ? (
        <ImageWithSkeleton
          alt={`Photo of ${place.name}`}
          className="h-8xl w-full rounded-xl"
          loading="eager"
          src={place.photoUrl}
        />
      ) : null}
      <div className="flex items-start justify-between gap-md">
        <div className="grid gap-xs">
          <h2 className="text-lg font-bold text-[var(--color-text)]">
            {place.name}
          </h2>
          <p className={mutedTextClass}>{placeDetails(place)}</p>
        </div>
        <button
          aria-label="Close place details"
          className="grid size-5xl shrink-0 place-items-center rounded-full border border-[var(--color-border)] text-[var(--color-muted)] transition hover:text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/40"
          onClick={onClose}
          type="button"
        >
          <X
            aria-hidden="true"
            className="size-lg"
          />
        </button>
      </div>
      <div className="flex flex-wrap gap-sm">
        {place.openingHours ? (
          <span className="inline-flex items-center gap-xs rounded-full bg-[var(--color-bg)] px-md py-xs text-tiny text-[var(--color-text)]">
            <Clock3
              aria-hidden="true"
              className="size-md text-[var(--color-primary)]"
            />
            {place.openingHours}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-xs rounded-full bg-[var(--color-bg)] px-md py-xs text-tiny text-[var(--color-text)]">
          <Users
            aria-hidden="true"
            className="size-md text-[var(--color-primary)]"
          />
          Visitor accessible
        </span>
      </div>
      {place.description ? (
        <p className="text-sm leading-relaxed text-[var(--color-muted)]">
          {place.description}
        </p>
      ) : null}
    </section>
  );
}

const placeToneClass: Record<string, string> = {
  blue: 'bg-[#328cf2]',
  orange: 'bg-[#ff8c3b]',
  purple: 'bg-[#8050d5]',
};

function GuestPlaceRow({
  place,
  lowData,
  selected,
  onOpen,
}: {
  place: StudentPlace;
  lowData: boolean;
  selected: boolean;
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
      aria-pressed={selected}
      className={`flex w-full items-center gap-md rounded-2xl border bg-[var(--color-surface)] px-md py-md text-left transition hover:border-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/40 ${selected ? 'border-[var(--color-primary)]' : 'border-[var(--color-border)]'}`}
      onClick={onOpen}
      type="button"
    >
      {place.photoUrl && !lowData ? (
        <ImageWithSkeleton
          alt=""
          className="size-5xl shrink-0 rounded-xl"
          src={place.photoUrl}
        />
      ) : (
        <span
          className={`grid size-5xl shrink-0 place-items-center rounded-xl text-white ${
            placeToneClass[tone] ?? placeToneClass.blue
          }`}
        >
          <Icon
            aria-hidden="true"
            className="size-xl"
          />
        </span>
      )}
      <span className="grid min-w-0 flex-1 gap-3xs">
        <span className="truncate text-sm font-bold text-[var(--color-text)]">
          {place.name}
        </span>
        <span className="truncate text-xs text-[var(--color-muted)]">
          {placeDetails(place)}
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-lg shrink-0 text-[var(--color-muted)]"
      />
    </button>
  );
}

export function GuestPage({
  initialSchoolId,
}: {
  initialSchoolId: string;
}) {
  const {
    schools,
    status: schoolsStatus,
    error: schoolsError,
  } = useSchoolOptions();
  const [schoolId, setSchoolId] = useState(initialSchoolId.trim());
  const [places, setPlaces] = useState<StudentPlace[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    initialSchoolId.trim() ? 'loading' : 'ready',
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

  function handleSchoolChange(value: string) {
    setSchoolId(value);
    setSelectedPlaceId(null);
    setQuery('');
    setPlaces([]);
    setErrorMessage('');
    setStatus(value ? 'loading' : 'ready');

    try {
      const nextPath = value
        ? `/guest?school=${encodeURIComponent(value)}`
        : '/guest';

      window.history.replaceState(null, '', nextPath);
    } catch {
      // The URL only mirrors the selected school; the page still works.
    }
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

  return (
    <div className="guest-page min-h-svh bg-[var(--color-bg)] text-[var(--color-text)]">
      <GuestHeader />
      <main className="guest-page-main">
        <div className="grid gap-xs">
          <h1 className="guest-page-title text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
            {schoolId
              ? 'Explore campus as a guest'
              : 'Choose a school to continue'}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--color-muted)]">
            {schoolId
              ? 'Search and use the map for places this school marked as visitor-accessible.'
              : 'Pick a school to search and see the places it marked as visitor-accessible.'}
          </p>
        </div>

        <section
          aria-label="Guest school"
          className={`${cardClass} guest-school-picker`}
        >
          <AuthSelectField
            disabled={schoolsStatus === 'loading'}
            icon={(
              <Building2
                aria-hidden="true"
                className="size-lg"
              />
            )}
            id="guest-school-select"
            label="School"
            onChange={(event) => {
              handleSchoolChange(event.target.value);
            }}
            value={schoolId}
            variant="app"
          >
            <option value="">
              {schoolsStatus === 'loading'
                ? 'Loading schools...'
                : 'Choose a school'}
            </option>
            {schools.map((school) => {
              return (
                <option
                  key={school.id}
                  value={school.id}
                >
                  {school.name}
                </option>
              );
            })}
          </AuthSelectField>
          {schoolsStatus === 'error' ? (
            <p
              className={appErrorClass}
              role="alert"
            >
              {schoolsError || 'School options are unavailable right now.'}
            </p>
          ) : null}
          <p className={mutedTextClass}>
            {schoolId
              ? 'Switch schools to explore another campus.'
              : 'Guests see only places marked visitor-accessible.'}
          </p>
        </section>

        {schoolId ? (
          <>
            <ValidatedForm
              className="flex items-center gap-sm"
              onSubmit={handleSubmit}
            >
              <label className="flex h-6xl flex-1 items-center gap-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-md focus-within:border-[var(--color-primary)]">
                <span className="sr-only">Search visitor places</span>
                <Search
                  aria-hidden="true"
                  className="size-lg shrink-0 text-[var(--color-muted)]"
                />
                <input
                  aria-label="Search visitor places"
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-muted)]"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search visitor places"
                  value={query}
                />
                {query ? (
                  <button
                    aria-label="Clear search"
                    className="grid size-5xl shrink-0 place-items-center rounded-full text-[var(--color-muted)] transition hover:bg-[var(--color-bg)] hover:text-[var(--color-text)]"
                    onClick={() => setQuery('')}
                    type="button"
                  >
                    <X
                      aria-hidden="true"
                      className="size-lg"
                    />
                  </button>
                ) : null}
              </label>
            </ValidatedForm>

            {status === 'loading' ? (
              <p
                className="text-sm text-[var(--color-muted)]"
                role="status"
              >
                Loading visitor places...
              </p>
            ) : null}

            {status === 'error' ? (
              <section
                className={cardClass}
                role="alert"
              >
                <h2 className={sectionTitleClass}>
                  Could not load visitor places
                </h2>
                <p className={mutedTextClass}>{errorMessage}</p>
                <button
                  className={outlineButtonClass}
                  onClick={handleRetry}
                  type="button"
                >
                  TRY AGAIN
                </button>
              </section>
            ) : null}

            {status === 'ready' && places.length === 0 ? (
              <section className={cardClass}>
                <h2 className={sectionTitleClass}>No visitor places yet</h2>
                <p className={mutedTextClass}>
                  This school has not marked any places as visitor-accessible
                  yet.
                </p>
              </section>
            ) : null}

            {status === 'ready' && places.length > 0 ? (
              <div className="guest-workspace grid gap-2xl lg:grid-cols-[minmax(0,1.1fr)_minmax(20rem,0.9fr)] lg:items-start">
                <section
                  aria-labelledby="guest-places-heading"
                  className="guest-results order-1 grid content-start gap-lg lg:order-1"
                >
                  {selectedPlace ? (
                    <GuestPlaceDetails
                      lowData={lowData}
                      onClose={() => setSelectedPlaceId(null)}
                      place={selectedPlace}
                    />
                  ) : null}
                  {!trimmedQuery && recent.length > 0 ? (
                    <div className="grid gap-sm">
                      <div className={sectionHeadingRowClass}>
                        <h2
                          className={sectionTitleClass}
                          id="guest-recent-heading"
                        >
                          Recent searches
                        </h2>
                        <button
                          className="text-xs font-semibold text-[var(--color-primary)] transition hover:text-[var(--color-primary-hover)]"
                          onClick={handleClearRecent}
                          type="button"
                        >
                          Clear
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-sm">
                        {recent.map((term) => {
                          return (
                            <button
                              className="inline-flex items-center gap-xs rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-md py-xs text-xs text-[var(--color-text)] transition hover:border-[var(--color-primary)]"
                              key={term}
                              onClick={() => handleSelectRecent(term)}
                              type="button"
                            >
                              <Clock3
                                aria-hidden="true"
                                className="size-md text-[var(--color-muted)]"
                              />
                              <span>{term}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  <div className="grid gap-md">
                    <div className={sectionHeadingRowClass}>
                      <h2
                        className={sectionTitleClass}
                        id="guest-places-heading"
                      >
                        {trimmedQuery ? 'Search results' : 'Visitor places'}
                      </h2>
                      <span className="text-tiny uppercase tracking-caps text-[var(--color-muted)]">
                        {results.length}{' '}
                        {results.length === 1 ? 'PLACE' : 'PLACES'}
                      </span>
                    </div>
                    {results.length === 0 ? (
                      <div className={cardClass}>
                        <h3 className="text-base font-bold text-[var(--color-text)]">
                          No visitor place found
                        </h3>
                        <p className={mutedTextClass}>
                          Check the spelling or try another search.
                        </p>
                      </div>
                    ) : (
                      <div className="grid gap-sm">
                        {results.map((place) => {
                          return (
                            <GuestPlaceRow
                              key={place.id}
                              lowData={lowData}
                              onOpen={() => handleOpenPlace(place)}
                              place={place}
                              selected={place.id === selectedPlaceId}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>

                <div className="guest-map-column order-2 grid gap-md lg:sticky lg:top-lg lg:order-2">
                  {pins.length > 0 ? (
                    <section
                      aria-labelledby="guest-map-heading"
                      className="grid gap-md"
                    >
                      <div className={sectionHeadingRowClass}>
                        <h2
                          className={sectionTitleClass}
                          id="guest-map-heading"
                        >
                          Visitor map
                        </h2>
                        <span className="text-tiny text-[var(--color-muted)]">
                          Select a pin for details
                        </span>
                      </div>
                      {!isClientReady ? (
                        <div
                          className="grid h-[clamp(340px,52svh,520px)] min-h-9xl place-items-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
                          role="status"
                        >
                          <p className="text-sm text-[var(--color-muted)]">
                            Loading map...
                          </p>
                        </div>
                      ) : null}
                      {isClientReady && !mapActive ? (
                        <section className={cardClass}>
                          <h2 className={sectionTitleClass}>
                            Low data mode is on
                          </h2>
                          <p className={mutedTextClass}>
                            Load the map when you need it to save data.
                          </p>
                          <button
                            className={`${outlineButtonClass} w-full`}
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
                  ) : (
                    <section className={cardClass}>
                      <h2 className={sectionTitleClass}>
                        Map locations are not ready
                      </h2>
                      <p className={mutedTextClass}>
                        These visitor places do not have map coordinates yet.
                        You can still browse the list.
                      </p>
                    </section>
                  )}
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </main>
    </div>
  );
}
