import Link from 'next/link';
import {
  notFound,
} from 'next/navigation';
import {
  ArrowLeft,
} from 'lucide-react';
import {
  NavigateScreen,
} from '@/components/map/navigate-screen';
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

export default async function NavigatePage({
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
      <main className="app-screen navigate-screen">
        <div className="detail-page-title">
          <Link
            aria-label="Back to search"
            href="/search"
          >
            <ArrowLeft aria-hidden="true" />
          </Link>
          <h1>Directions</h1>
        </div>
        <section className="location-state">
          <h2>
            {isNotConfigured
              ? 'Campus places are not available yet'
              : 'This place could not be loaded'}
          </h2>
          <p>
            {isNotConfigured
              ? 'Directions will appear after your school sets up campus places.'
              : 'Campus places are unavailable right now. Try again shortly.'}
          </p>
          <Link
            className="outline-action"
            href="/search"
          >
            SEARCH CAMPUS PLACES
          </Link>
        </section>
      </main>
    );
  }

  return <NavigateScreen detail={detail} />;
}
