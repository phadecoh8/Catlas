import Link from 'next/link';
import {
  notFound,
} from 'next/navigation';
import {
  ArrowLeft,
  Route,
} from 'lucide-react';
import {
  BookmarkButton,
} from '@/components/location/bookmark-button';
import {
  IndoorList,
} from '@/components/location/indoor-list';
import {
  LocationCard,
} from '@/components/location/location-card';
import {
  OfflinePlaceSaver,
} from '@/components/location/offline-place-saver';
import {
  ReportProblemDialog,
} from '@/components/location/report-problem-dialog';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import type {
  StudentPlaceDetail,
} from '@/lib/student/place-data';
import {
  loadStudentPlaceDetail,
} from '@/lib/student/places';

export default async function LocationDetailsPage({
  params,
}: {
  params: Promise<{
    id: string;
  }>;
}) {
  const {
    id,
  } = await params;
  const session = await getSession();
  const config = getSupabaseAdminConfig();
  const schoolId = session?.user.role === 'student'
    ? session.user.schoolId
    : null;
  let detail: StudentPlaceDetail | null = null;
  let isNotConfigured = false;

  if (!config || !schoolId) {
    isNotConfigured = true;
  } else {
    const result = await loadStudentPlaceDetail(
      config,
      schoolId,
      id,
    );

    if (result.ok) {
      detail = result.detail;
    } else if (result.error === 'not_found') {
      notFound();
    }
  }

  if (!detail) {
    return (
      <main className="app-screen location-screen">
        <div className="detail-page-title">
          <Link aria-label="Back to search" href="/search">
            <ArrowLeft aria-hidden="true" />
          </Link>
          <h1>Building details</h1>
        </div>
        <section className="location-state">
          <h2>
            {isNotConfigured
              ? 'Campus places are not available yet'
              : 'This place could not be loaded'}
          </h2>
          <p>
            {isNotConfigured
              ? 'Campus place details will appear after your school sets them up.'
              : 'Campus places are unavailable right now. Try again shortly.'}
          </p>
          <Link className="outline-action" href="/search">
            SEARCH CAMPUS PLACES
          </Link>
        </section>
      </main>
    );
  }

  const {
    place,
    building,
    locations,
    indoorPlaces,
  } = detail;
  const buildingNote = place.kind === 'location'
    && building.description
    && building.description !== place.description
    ? building.description
    : '';

  return (
    <main className="app-screen location-screen">
      <div className="detail-page-title">
        <Link aria-label="Back to search" href="/search">
          <ArrowLeft aria-hidden="true" />
        </Link>
        <h1>Building details</h1>
      </div>

      <LocationCard place={place} />

      <section
        aria-labelledby="inside-heading"
        className="inside-building-section"
      >
        <h2 id="inside-heading">Inside this building</h2>
        <IndoorList
          indoorPlaces={indoorPlaces}
          locations={locations}
        />
      </section>

      <div className="detail-actions">
        {place.lat !== null && place.lng !== null ? (
          <Link
            className="primary-action"
            href={`/navigate/${place.id}`}
          >
            <Route aria-hidden="true" />
            GET DIRECTIONS
          </Link>
        ) : null}
        <BookmarkButton placeId={place.id} />
        <ReportProblemDialog locationId={place.id} />
      </div>
      {buildingNote ? (
        <p className="building-note">{buildingNote}</p>
      ) : null}
      <OfflinePlaceSaver detail={detail} />
    </main>
  );
}
