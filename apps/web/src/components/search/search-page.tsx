'use client';

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import Link from 'next/link';
import {
  CalmCat,
} from '@/components/cats/calm-cat';
import {
  placeIconFor,
} from '@/components/location/place-icon';
import {
  SearchFilters,
} from '@/components/search/search-filters';
import {
  Check,
  ChevronRight,
  Clock3,
  Search as SearchIcon,
} from 'lucide-react';
import {
  fetchStudentPlaces,
} from '@/lib/student/client';
import {
  filterStudentPlaces,
  groupCategories,
  placeDetails,
  type StudentPlace,
  type StudentPlaceTab,
} from '@/lib/student/place-data';
import {
  addRecentSearch,
  readRecentSearches,
  writeRecentSearches,
} from '@/lib/student/recent-searches';

const TABS: StudentPlaceTab[] = [
  'All',
  'Buildings',
  'Rooms',
];

const CAMPUS_PLACE_PREVIEW_COUNT = 6;

function SearchPlaceRow({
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
    <Link
      className="search-place-row"
      href={`/location/${place.id}`}
      onClick={onOpen}
    >
      <span className={`place-icon ${tone}`}>
        <Icon aria-hidden="true" />
      </span>
      <span className="place-copy">
        <span className="place-name">{place.name}</span>
        <span className="place-details">{placeDetails(place)}</span>
      </span>
      <ChevronRight aria-hidden="true" className="place-chevron" />
    </Link>
  );
}

function SearchErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <section className="search-error-state" role="alert">
      <h2>Could not load places</h2>
      <p>{message}</p>
      <button
        className="outline-action"
        onClick={onRetry}
        type="button"
      >
        TRY AGAIN
      </button>
    </section>
  );
}

function SearchStart({
  errorMessage,
  onClearRecent,
  onOpenPlace,
  onRetry,
  onSelectSearch,
  places,
  recent,
  status,
}: {
  errorMessage: string;
  onClearRecent: () => void;
  onOpenPlace: () => void;
  onRetry: () => void;
  onSelectSearch: (query: string) => void;
  places: StudentPlace[];
  recent: string[];
  status: 'loading' | 'ready' | 'error';
}) {
  return (
    <div className="search-start-content">
      <section aria-labelledby="recent-searches-heading">
        <div className="search-start-heading">
          <h2 id="recent-searches-heading">Recent searches</h2>
          {recent.length > 0 ? (
            <button onClick={onClearRecent} type="button">Clear</button>
          ) : null}
        </div>
        {recent.length > 0 ? (
          <div className="search-start-list">
            {recent.map((term) => (
              <button
                className="search-start-row"
                key={term}
                onClick={() => onSelectSearch(term)}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className="search-list-thumbnail"
                />
                <span className="search-start-copy">
                  <strong>{term}</strong>
                  <span>Recent search</span>
                </span>
                <Clock3
                  aria-hidden="true"
                  className="search-start-bookmark"
                />
              </button>
            ))}
          </div>
        ) : (
          <p className="search-status-message">
            Your recent searches will appear here.
          </p>
        )}
      </section>

      <section
        aria-labelledby="campus-places-heading"
        className="most-bookmarked-section"
      >
        <h2 id="campus-places-heading">Campus places</h2>
        {status === 'loading' ? (
          <p className="search-status-message">
            Loading campus places...
          </p>
        ) : null}
        {status === 'error' ? (
          <SearchErrorState
            message={errorMessage}
            onRetry={onRetry}
          />
        ) : null}
        {status === 'ready' && places.length === 0 ? (
          <p className="search-status-message">
            Your school has not added campus places yet.
          </p>
        ) : null}
        {status === 'ready' && places.length > 0 ? (
          <div className="search-start-list">
            {places
              .slice(0, CAMPUS_PLACE_PREVIEW_COUNT)
              .map((place) => (
                <Link
                  className="search-start-row"
                  href={`/location/${place.id}`}
                  key={place.id}
                  onClick={onOpenPlace}
                >
                  <span
                    aria-hidden="true"
                    className="search-list-thumbnail"
                  />
                  <span className="search-start-copy">
                    <strong>{place.name}</strong>
                    <span>{placeDetails(place)}</span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="search-start-bookmark"
                  />
                </Link>
              ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}

function SearchEmptyState({
  hasPlaces,
}: {
  hasPlaces: boolean;
}) {
  return (
    <section className="search-empty-state">
      <CalmCat className="search-empty-avatar" size={96} />
      <h2>{hasPlaces ? 'No place found' : 'No campus places yet'}</h2>
      <p>
        {hasPlaces
          ? 'Check the spelling or try a building name'
          : 'Your school has not added campus places yet.'}
      </p>
      <Link href="/settings/feedback">
        {hasPlaces ? 'Report a missing place' : 'Send feedback'}
      </Link>
    </section>
  );
}

export function SearchPage({
  initialQuery,
}: {
  initialQuery: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<StudentPlaceTab>('All');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [places, setPlaces] = useState<StudentPlace[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setRecent(readRecentSearches());
  }, []);

  useEffect(() => {
    let cancelled = false;

    setStatus('loading');
    setErrorMessage('');

    fetchStudentPlaces()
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
  }, [reloadToken]);

  const categories = useMemo(() => {
    return groupCategories(
      places.filter((place) => {
        return place.kind === 'location';
      }),
    );
  }, [places]);

  const results = useMemo(() => {
    return filterStudentPlaces(
      places,
      query,
      activeTab,
      selectedCategory,
    );
  }, [
    activeTab,
    places,
    query,
    selectedCategory,
  ]);

  const trimmedQuery = query.trim();
  const isStart = trimmedQuery.length === 0;

  function rememberSearch(term: string) {
    setRecent((current) => {
      const next = addRecentSearch(current, term);

      writeRecentSearches(next);
      return next;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (trimmedQuery) {
      rememberSearch(trimmedQuery);
    }
  }

  function handleSelectSearch(term: string) {
    setQuery(term);
    setActiveTab('All');
    rememberSearch(term);
  }

  function handleOpenPlace() {
    if (trimmedQuery) {
      rememberSearch(trimmedQuery);
    }
  }

  function handleClearRecent() {
    setRecent([]);
    writeRecentSearches([]);
  }

  function handleRetry() {
    setReloadToken((current) => current + 1);
  }

  const showFilters = !isStart
    && status === 'ready'
    && categories.length > 0;

  return (
    <main className="app-screen search-screen">
      <h1 className="route-heading">Search</h1>

      <form className="search-form" onSubmit={handleSubmit}>
        <label className="search-input-wrap">
          <SearchIcon aria-hidden="true" />
          <input
            aria-label="Search campus places"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search buildings, rooms or courses"
            value={query}
          />
          {query ? (
            <button
              aria-label="Clear search"
              onClick={() => setQuery('')}
              type="button"
            >
              ×
            </button>
          ) : null}
        </label>
        {showFilters ? (
          <SearchFilters
            categories={categories}
            onSelectCategory={setSelectedCategory}
            resultCount={results.length}
            selectedCategory={selectedCategory}
          />
        ) : null}
      </form>

      {isStart ? (
        <SearchStart
          errorMessage={errorMessage}
          onClearRecent={handleClearRecent}
          onOpenPlace={handleOpenPlace}
          onRetry={handleRetry}
          onSelectSearch={handleSelectSearch}
          places={places}
          recent={recent}
          status={status}
        />
      ) : null}

      {!isStart && status === 'loading' ? (
        <p className="search-status-message">Loading campus places...</p>
      ) : null}

      {!isStart && status === 'error' ? (
        <SearchErrorState
          message={errorMessage}
          onRetry={handleRetry}
        />
      ) : null}

      {!isStart && status === 'ready' ? (
        <>
          <div aria-label="Search categories" className="search-tabs">
            {TABS.map((tab) => (
              <button
                aria-current={activeTab === tab ? 'page' : undefined}
                className={
                  `search-tab${activeTab === tab ? ' selected' : ''}`
                }
                key={tab}
                onClick={() => setActiveTab(tab)}
                type="button"
              >
                {activeTab === tab ? <Check aria-hidden="true" /> : null}
                {tab}
              </button>
            ))}
          </div>

          {results.length === 0 ? (
            <SearchEmptyState hasPlaces={places.length > 0} />
          ) : (
            <section
              aria-labelledby="results-heading"
              className="search-results-section"
            >
              <div className="search-results-heading">
                <h2 id="results-heading">Results</h2>
                <span>
                  {results.length} {results.length === 1 ? 'PLACE' : 'PLACES'}
                </span>
              </div>
              <div className="search-place-list">
                {results.map((place) => (
                  <SearchPlaceRow
                    key={place.id}
                    onOpen={handleOpenPlace}
                    place={place}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      ) : null}
    </main>
  );
}
