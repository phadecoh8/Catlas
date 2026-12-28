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
  filterStudentPlaces,
  placeDetails,
  type StudentPlace,
} from '@/lib/student/place-data';

type CollectionKind = 'faculties' | 'classrooms';

const COLLECTIONS: Record<
  CollectionKind,
  {
    title: string;
    description: string;
    emptyMessage: string;
    searchTerms: string[];
  }
> = {
  faculties: {
    title: 'Faculties',
    description: 'Browse faculty buildings and campus locations.',
    emptyMessage: 'Your school has not added any faculty locations yet.',
    searchTerms: [
      'faculty',
      'faculties',
    ],
  },
  classrooms: {
    title: 'Classrooms',
    description: 'Browse classrooms and lecture spaces on campus.',
    emptyMessage: 'Your school has not added any classrooms yet.',
    searchTerms: [
      'classroom',
      'class room',
      'lecture hall',
      'lecture room',
      'lecture theatre',
    ],
  },
};

function matchCollection(
  places: readonly StudentPlace[],
  searchTerms: readonly string[],
): StudentPlace[] {
  return places.filter((place) => {
    return searchTerms.some((term) => {
      return filterStudentPlaces([
        place,
      ], term).length > 0;
    });
  });
}

function CollectionCard({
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
        <small>{place.category || 'CAMPUS PLACE'}</small>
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

export function CampusPlaceCollection({
  kind,
}: {
  kind: CollectionKind;
}) {
  const collection = COLLECTIONS[kind];
  const [places, setPlaces] = useState<StudentPlace[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const matchingPlaces = useMemo(() => {
    return matchCollection(places, collection.searchTerms);
  }, [collection.searchTerms, places]);

  useEffect(() => {
    let cancelled = false;

    setStatus('loading');
    setErrorMessage('');

    fetchStudentPlaces().then((result) => {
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

  return (
    <main className="app-screen information-screen campus-collection-screen">
      <div className="detail-page-title">
        <AppBackLink
          href="/home"
          label="Back to home"
        />
        <h1>{collection.title}</h1>
      </div>
      <p className="campus-collection-description">
        {collection.description}
      </p>

      {status === 'loading' ? (
        <p className="search-status-message">Loading campus places...</p>
      ) : null}

      {status === 'error' ? (
        <section className="search-error-state" role="alert">
          <h2>Could not load places</h2>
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

      {status === 'ready' && matchingPlaces.length > 0 ? (
        <section
          aria-label={collection.title}
          className="campus-collection-grid"
        >
          {matchingPlaces.map((place) => (
            <CollectionCard
              key={place.id}
              place={place}
            />
          ))}
        </section>
      ) : null}

      {status === 'ready' && matchingPlaces.length === 0 ? (
        <section className="search-empty-state">
          <CalmCat className="search-empty-avatar" size={96} />
          <h2>No {collection.title.toLowerCase()} listed yet</h2>
          <p>{collection.emptyMessage}</p>
        </section>
      ) : null}
    </main>
  );
}
