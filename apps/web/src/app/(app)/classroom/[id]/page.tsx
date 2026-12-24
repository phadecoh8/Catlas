import Link from 'next/link';
import {
  ChevronRight,
  CircleHelp,
  Clock,
  Presentation,
  Waypoints,
} from 'lucide-react';
import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  getSession,
} from '@/lib/auth/session';
import {
  formatLagosDateTime,
  formatLagosTime,
} from '@/lib/format-date';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  hasClassScope,
  loadStudentClassUpdate,
  type StudentClassUpdate,
} from '@/lib/student/content';

export const dynamic = 'force-dynamic';

const STATUS_LABELS: Record<StudentClassUpdate['status'], string> = {
  scheduled: 'SCHEDULED',
  cancelled: 'CANCELLED',
  moved: 'MOVED',
};

function formatTimeRange(update: StudentClassUpdate): string {
  const start = formatLagosTime(update.startsAt);

  if (!update.endsAt) {
    return start;
  }

  return `${start} - ${formatLagosTime(update.endsAt)}`;
}

function formatPrevious(update: StudentClassUpdate): string {
  const parts: string[] = [];

  if (update.previousVenue) {
    parts.push(update.previousVenue);
  }

  if (update.previousStartsAt) {
    const previousStart = formatLagosDateTime(update.previousStartsAt);
    const previousTime = formatLagosTime(update.previousStartsAt);
    const previousEnd = update.previousEndsAt
      ? ` - ${formatLagosTime(update.previousEndsAt)}`
      : '';

    parts.push(`${previousStart} · ${previousTime}${previousEnd}`);
  }

  return parts.join(' · ');
}

export default async function ClassDetailsPage({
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
  const user = session?.user.role === 'student'
    ? session.user
    : null;
  let item: StudentClassUpdate | null = null;
  let loadState:
    | 'ready'
    | 'signed_out'
    | 'unconfigured'
    | 'missing_scope'
    | 'not_found'
    | 'failed' = 'ready';

  if (!user) {
    loadState = 'signed_out';
  } else if (!config) {
    loadState = 'unconfigured';
  } else if (!hasClassScope(user)) {
    loadState = 'missing_scope';
  } else {
    const result = await loadStudentClassUpdate(config, user, id);

    if (result.ok) {
      item = result.item;
    } else if (result.error === 'not_found') {
      loadState = 'not_found';
    } else if (result.error === 'missing_scope') {
      loadState = 'missing_scope';
    } else {
      loadState = 'failed';
    }
  }

  const previous = item ? formatPrevious(item) : '';
  const scopeLabel = user && user.level && user.department
    ? `${user.level} level · ${user.department}`
    : '';

  return (
    <main className="app-screen information-screen class-detail-screen">
      <div className="detail-page-title">
        <AppBackLink
          href="/classroom"
          label="Back to classroom"
        />
        <h1>Class details</h1>
        <Link
          aria-label="Help"
          className="class-details-help"
          href="/help"
        >
          <CircleHelp aria-hidden="true" />
        </Link>
      </div>

      {loadState !== 'ready' || !item ? (
        <section className="location-state">
          {loadState === 'signed_out' ? (
            <>
              <h2>Sign in to view this class</h2>
              <p>
                Use a student account to see class updates for your department
                and level.
              </p>
            </>
          ) : null}
          {loadState === 'unconfigured' ? (
            <>
              <h2>Classes are unavailable</h2>
              <p>
                Your school has not connected the classroom service yet.
              </p>
            </>
          ) : null}
          {loadState === 'missing_scope' ? (
            <>
              <h2>Class scope is incomplete</h2>
              <p>
                Your account is missing department or level details.
              </p>
            </>
          ) : null}
          {loadState === 'not_found' ? (
            <>
              <h2>Class not found</h2>
              <p>
                This class update does not exist or is outside your department
                and level.
              </p>
            </>
          ) : null}
          {loadState === 'failed' ? (
            <>
              <h2>Class is unavailable right now</h2>
              <p>Try again shortly.</p>
            </>
          ) : null}
          <Link className="outline-action" href="/classroom">
            BACK TO CLASSROOM
          </Link>
        </section>
      ) : (
        <>
          <section className="class-detail-summary">
            <div className="class-detail-heading">
              <h2>{item.courseCode}</h2>
              <span className={`class-status class-status-${item.status}`}>
                {STATUS_LABELS[item.status]}
              </span>
            </div>
            <h3>{item.courseTitle}</h3>
            {scopeLabel ? <p>{scopeLabel}</p> : null}
          </section>

          <section aria-label="Class schedule" className="class-schedule-card">
            <div className="class-schedule-heading">
              <strong>
                {formatLagosDateTime(item.startsAt)} · {formatTimeRange(item)}
              </strong>
            </div>
            <p>{item.venue}</p>
            {item.status !== 'scheduled' && previous ? (
              <p>Previously: {previous}</p>
            ) : null}
            {item.notes ? <p>{item.notes}</p> : null}
          </section>

          <section
            aria-labelledby="where-to-go-heading"
            className="class-place-section"
          >
            <h2 id="where-to-go-heading">Where to go</h2>
            {item.locationId ? (
              <>
                <Link
                  className="class-room-row"
                  href={`/location/${item.locationId}`}
                >
                  <span className="preference-icon blue">
                    <Presentation aria-hidden="true" />
                  </span>
                  <span className="preference-copy">
                    <strong>{item.venue}</strong>
                    <span>Open linked campus location</span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="settings-chevron"
                  />
                </Link>
                <Link
                  className="class-directions-button"
                  href={`/navigate/${item.locationId}`}
                >
                  <Waypoints aria-hidden="true" />
                  DIRECTIONS TO CLASS
                </Link>
              </>
            ) : (
              <p className="location-state">
                <Clock aria-hidden="true" />
                This class has no linked campus location yet.
              </p>
            )}
          </section>
        </>
      )}
    </main>
  );
}
