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
import Link from 'next/link';
import {
  StudentPageFrame,
} from '@/components/layout/student-page-frame';
import {
  ImageWithSkeleton,
} from '@/components/ui/image-with-skeleton';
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
  Bookmark,
  Check,
  ChevronRight,
  Clock3,
  Search as SearchIcon,
  X,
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
  categories,
  errorMessage,
  onClearRecent,
  onOpenPlace,
  onRetry,
  onSelectSearch,
  onSelectCategory,
  places,
  recent,
  status,
}: {
  errorMessage: string;
  categories: string[];
  onClearRecent: () => void;
  onOpenPlace: () => void;
  onRetry: () => void;
  onSelectSearch: (query: string) => void;
  onSelectCategory: (category: string) => void;
  places: StudentPlace[];
  recent: string[];
  status: 'loading' | 'ready' | 'error';
}) {
  return (
    <div className="search-start-content">
      <section aria-labelledby="popular-places-heading" className="search-popular">
        <div className="search-start-heading">
          <div>
            <p className="page-eyebrow">POPULAR NOW</p>
            <h2 id="popular-places-heading">Places students visit</h2>
          </div>
        </div>
        {categories.length > 0 ? (
          <div className="search-category-chips">
            {categories.slice(0, 4).map((category) => (
              <button
                key={category}
                onClick={() => onSelectCategory(category)}
                type="button"
              >
                {category}
              </button>
            ))}
          </div>
        ) : null}
        {status === 'loading' ? (
          <p className="search-status-message">Loading campus places...</p>
        ) : null}
        {status === 'error' ? (
          <SearchErrorState message={errorMessage} onRetry={onRetry} />
        ) : null}
        {status === 'ready' && places.length === 0 ? (
          <SearchEmptyState hasPlaces={false} />
        ) : null}
        {status === 'ready' && places.length > 0 ? (
          <div className="search-popular-grid">
            {places.slice(0, 3).map((place, index) => {
              const {
                Icon,
                tone,
              } = placeIconFor(`${place.category} ${place.name}`, place.kind);

              return (
                <Link
                  className="search-popular-card"
                  href={`/location/${place.id}`}
                  key={place.id}
                  onClick={onOpenPlace}
                >
                  <span className={`search-popular-image tone-${index}`}>
                    {place.photoUrl ? (
                      <>
                        <Icon
                          aria-hidden="true"
                          className={`search-popular-fallback tone-${tone}`}
                        />
                        <ImageWithSkeleton
                          alt=""
                          src={place.photoUrl}
                        />
                      </>
                    ) : (
                      <Icon aria-hidden="true" className={`tone-${tone}`} />
                    )}
                    <span aria-hidden="true" className="search-popular-save">
                      <Bookmark aria-hidden="true" />
                    </span>
                  </span>
                  <span className="search-popular-copy">
                    <small>{place.category || 'CAMPUS PLACE'}</small>
                    <strong>{place.name}</strong>
                    {place.buildingName
                      && place.buildingName !== place.name ? (
                        <span>{place.buildingName}</span>
                      ) : null}
                  </span>
                </Link>
              );
            })}
          </div>
        ) : null}
      </section>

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

  function handleSelectCategory(category: string) {
    setQuery(category);
    setSelectedCategory(category);
    setActiveTab('All');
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
    <StudentPageFrame route="search">
      <main className="app-screen search-screen">
        <p className="page-kicker">Buildings, rooms, offices and more</p>
        <h1 className="route-heading">Search campus</h1>

        <ValidatedForm className="search-form" onSubmit={handleSubmit}>
          <label className="search-input-wrap">
            <SearchIcon aria-hidden="true" />
            <input
              aria-label="Search campus places"
              autoComplete="off"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try ‘Engineering Complex’"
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
          {showFilters ? (
            <SearchFilters
              categories={categories}
              onSelectCategory={setSelectedCategory}
              resultCount={results.length}
              selectedCategory={selectedCategory}
            />
          ) : null}
        </ValidatedForm>

        {isStart ? (
          <SearchStart
            categories={categories.map((category) => category.name)}
            errorMessage={errorMessage}
            onClearRecent={handleClearRecent}
            onOpenPlace={handleOpenPlace}
            onRetry={handleRetry}
            onSelectSearch={handleSelectSearch}
            onSelectCategory={handleSelectCategory}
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
    </StudentPageFrame>
  );
}
