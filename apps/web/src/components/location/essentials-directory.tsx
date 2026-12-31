'use client';

import {
  useEffect,
  useMemo,
  useState,
} from 'react';
import Link from 'next/link';
import {
  ChevronRight,
} from 'lucide-react';
import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  CalmCat,
} from '@/components/cats/calm-cat';
import {
  ImageWithSkeleton,
} from '@/components/ui/image-with-skeleton';
import {
  placeIconFor,
} from '@/components/location/place-icon';
import {
  fetchStudentPlaces,
} from '@/lib/student/client';
import {
  placeDetails,
  type StudentPlace,
} from '@/lib/student/place-data';
import {
  ESSENTIAL_CATEGORIES,
  findEssentialCategory,
} from '@/lib/places/essentials';

function EssentialCard({
  place,
}: {
  place: StudentPlace;
}) {
  const {
    Icon,
    tone,
  } = placeIconFor(`${place.category} ${place.name}`, place.kind);

  return (
    <Link
      className="campus-collection-card"
      href={`/location/${place.id}`}
    >
      <span className={`campus-collection-image tone-${tone}`}>
        {place.photoUrl ? (
          <ImageWithSkeleton
            alt=""
            src={place.photoUrl}
          />
        ) : (
          <Icon aria-hidden="true" />
        )}
      </span>
      <span className="campus-collection-copy">
        <small>{place.category || 'ESSENTIAL PLACE'}</small>
        <strong>{place.name}</strong>
        <span>{placeDetails(place)}</span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="campus-collection-chevron"
      />
    </Link>
  );
}

export function EssentialsDirectory() {
  const [places, setPlaces] = useState<StudentPlace[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    setStatus('loading');
    setErrorMessage('');

    fetchStudentPlaces().then((result) => {
      if (cancelled) {
        return;
      }

      if (result.ok) {
        setPlaces(result.places.filter((place) => {
          return place.kind === 'location'
            && findEssentialCategory(place.category) !== null;
        }));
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

  const visiblePlaces = useMemo(() => {
    if (!selectedCategory) {
      return places;
    }

    return places.filter((place) => {
      return findEssentialCategory(place.category) === selectedCategory;
    });
  }, [
    places,
    selectedCategory,
  ]);

  const hasEssentials = places.length > 0;

  return (
    <main className="app-screen information-screen campus-collection-screen">
      <div className="detail-page-title">
        <AppBackLink
          href="/home"
          label="Back to home"
        />
        <h1>Essentials</h1>
      </div>
      <p className="campus-collection-description">
        Find CBT centres, ICT centres, mini marts and relaxation centres on
        campus.
      </p>

      {status === 'ready' && hasEssentials ? (
        <div
          aria-label="Essential categories"
          className="essentials-category-tabs"
          role="tablist"
        >
          <button
            aria-selected={selectedCategory === ''}
            className={
              `essentials-category-chip${selectedCategory === '' ? ' selected' : ''}`
            }
            onClick={() => setSelectedCategory('')}
            role="tab"
            type="button"
          >
            All essentials
          </button>
          {ESSENTIAL_CATEGORIES.map((category) => {
            const count = places.filter((place) => {
              return findEssentialCategory(place.category) === category;
            }).length;
            const selected = selectedCategory === category;

            return (
              <button
                aria-selected={selected}
                className={
                  `essentials-category-chip${selected ? ' selected' : ''}`
                }
                key={category}
                onClick={() => setSelectedCategory(category)}
                role="tab"
                type="button"
              >
                {category} ({count})
              </button>
            );
          })}
        </div>
      ) : null}

      {status === 'loading' ? (
        <p className="search-status-message">Loading essential places...</p>
      ) : null}

      {status === 'error' ? (
        <section className="search-error-state" role="alert">
          <h2>Could not load essential places</h2>
          <p>{errorMessage}</p>
          <button
            className="outline-action"
            onClick={() => setReloadToken((current) => current + 1)}
            type="button"
          >
            TRY AGAIN
          </button>
        </section>
      ) : null}

      {status === 'ready' && visiblePlaces.length > 0 ? (
        <section
          aria-label="Essential places"
          className="campus-collection-grid"
        >
          {visiblePlaces.map((place) => (
            <EssentialCard
              key={place.id}
              place={place}
            />
          ))}
        </section>
      ) : null}

      {status === 'ready' && visiblePlaces.length === 0 ? (
        <section className="search-empty-state">
          <CalmCat className="search-empty-avatar" size={96} />
          <h2>
            {selectedCategory
              ? `No ${selectedCategory.toLowerCase()} places yet`
              : hasEssentials
                ? 'No places in this category'
                : 'No essentials listed yet'}
          </h2>
          <p>
            {selectedCategory
              ? `Your school has not added any ${selectedCategory.toLowerCase()} places yet.`
              : 'Your school has not added any essentials yet.'}
          </p>
        </section>
      ) : null}
    </main>
  );
}
