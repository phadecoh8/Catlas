import Link from 'next/link';
import {
  ClipboardList,
  Clock,
  MapPin,
} from 'lucide-react';
import {
  getSession,
} from '@/lib/auth/session';
import {
  formatLagosDateTime,
  formatLagosLongDate,
  formatLagosTime,
} from '@/lib/format-date';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  hasClassScope,
  loadStudentAssignments,
  loadStudentClassUpdates,
  type StudentAssignment,
  type StudentClassUpdate,
} from '@/lib/student/content';

export const dynamic = 'force-dynamic';

const STATUS_LABELS: Record<StudentClassUpdate['status'], string> = {
  scheduled: 'SCHEDULED',
  cancelled: 'CANCELLED',
  moved: 'MOVED',
};

function formatSchedule(update: StudentClassUpdate): string {
  const start = formatLagosTime(update.startsAt);
  const end = update.endsAt
    ? formatLagosTime(update.endsAt)
    : '';
  const time = end ? `${start} - ${end}` : start;

  return `${formatLagosDateTime(update.startsAt)} · ${time} · ${update.venue}`;
}

export default async function ClassroomPage() {
  const session = await getSession();
  const config = getSupabaseAdminConfig();
  const user = session?.user.role === 'student'
    ? session.user
    : null;
  let classUpdates: StudentClassUpdate[] = [];
  let assignments: StudentAssignment[] = [];
  let classFailed = false;
  let assignmentFailed = false;
  const hasScope = user ? hasClassScope(user) : false;

  if (config && user && hasScope) {
    const [classResult, assignmentResult] = await Promise.all([
      loadStudentClassUpdates(config, user),
      loadStudentAssignments(config, user),
    ]);

    if (classResult.ok) {
      classUpdates = classResult.items;
    } else {
      classFailed = true;
    }

    if (assignmentResult.ok) {
      assignments = assignmentResult.items;
    } else {
      assignmentFailed = true;
    }
  }

  const scopeBadge = user?.level ? `${user.level} LEVEL` : 'CLASSROOM';

  return (
    <main className="app-screen classroom-screen">
      <h1 className="route-heading">Classroom</h1>

      <div className="class-date-row">
        <strong>{formatLagosLongDate(new Date())}</strong>
        <span>{scopeBadge}</span>
      </div>

      <section aria-labelledby="class-updates-heading" className="class-section">
        <h2 id="class-updates-heading">Class updates</h2>
        {!user ? (
          <p className="location-state">
            Sign in with a student account to see your classes.
          </p>
        ) : !config ? (
          <p className="location-state">
            Classes are not available yet. Your school has not connected the
            classroom service.
          </p>
        ) : !hasScope ? (
          <p className="location-state">
            Your account is missing department or level details.
          </p>
        ) : classFailed ? (
          <p className="location-state">
            Classes are unavailable right now. Try again shortly.
          </p>
        ) : classUpdates.length === 0 ? (
          <p className="location-state">
            No class updates have been posted for your department and level
            yet.
          </p>
        ) : (
          <div className="class-card-list">
            {classUpdates.map((update) => {
              return (
                <article className="next-class-card" key={update.id}>
                  <Link
                    className="next-class-info"
                    href={`/classroom/${update.id}`}
                  >
                    <div className="class-course-row">
                      <strong>{update.courseCode}</strong>
                      <span
                        className={`class-status class-status-${update.status}`}
                      >
                        {STATUS_LABELS[update.status]}
                      </span>
                    </div>
                    <h3>{update.courseTitle}</h3>
                    <p>
                      <Clock aria-hidden="true" />
                      {formatSchedule(update)}
                    </p>
                    {update.status !== 'scheduled' ? (
                      <p>
                        Was:{' '}
                        {update.previousVenue || update.venue}
                        {update.previousStartsAt
                          ? ` · ${formatLagosDateTime(update.previousStartsAt)}`
                          : ''}
                      </p>
                    ) : null}
                    {update.notes ? <p>{update.notes}</p> : null}
                  </Link>
                  {update.locationId ? (
                    <Link
                      className="class-directions-button"
                      href={`/navigate/${update.locationId}`}
                    >
                      <MapPin aria-hidden="true" />
                      DIRECTIONS TO CLASS
                    </Link>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section
        aria-labelledby="assignments-heading"
        className="courses-section"
      >
        <h2 id="assignments-heading">Assignments</h2>
        {!user ? (
          <p className="location-state">
            Sign in with a student account to see your assignments.
          </p>
        ) : !config ? (
          <p className="location-state">
            Assignments are not available yet.
          </p>
        ) : !hasScope ? (
          <p className="location-state">
            Your account is missing department or level details.
          </p>
        ) : assignmentFailed ? (
          <p className="location-state">
            Assignments are unavailable right now. Try again shortly.
          </p>
        ) : assignments.length === 0 ? (
          <p className="location-state">
            No assignments have been posted for your department and level yet.
          </p>
        ) : (
          <div className="assignment-preview-list">
            {assignments.slice(0, 3)
              .map((assignment) => {
                return (
                  <div className="later-class-row" key={assignment.id}>
                    <span className="place-icon blue">
                      <ClipboardList aria-hidden="true" />
                    </span>
                    <span className="place-copy">
                      <strong>
                        {assignment.courseCode} · {assignment.title}
                      </strong>
                      <span>
                        Due {formatLagosDateTime(assignment.deadlineAt)}
                      </span>
                    </span>
                  </div>
                );
              })}
          </div>
        )}
        <Link className="outline-action" href="/assignments">
          VIEW ALL ASSIGNMENTS
        </Link>
      </section>
    </main>
  );
}
