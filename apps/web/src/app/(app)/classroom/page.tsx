import Link from 'next/link';
import {
  ClipboardList,
  CalendarDays,
  Clock,
  MapPin,
} from 'lucide-react';
import {
  StudentPageFrame,
} from '@/components/layout/student-page-frame';
import {
  getSession,
} from '@/lib/auth/session';
import {
  formatLagosDay,
  formatLagosDateTime,
  formatLagosLongDate,
  formatLagosTime,
  lagosDateKey,
} from '@/lib/format-date';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  hasClassScope,
  loadStudentAssignments,
  loadStudentClassUpdates,
  loadStudentWeeklySchedule,
  type StudentAssignment,
  type StudentClassUpdate,
} from '@/lib/student/content';
import {
  WEEKDAY_NAMES,
  type WeeklyScheduleEntry,
} from '@/lib/weekly-schedule';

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
  let weeklySchedule: WeeklyScheduleEntry[] = [];
  let classFailed = false;
  let assignmentFailed = false;
  let scheduleFailed = false;
  const hasScope = user ? hasClassScope(user) : false;

  if (config && user && hasScope) {
    const [
      classResult,
      assignmentResult,
      scheduleResult,
    ] = await Promise.all([
      loadStudentClassUpdates(config, user),
      loadStudentAssignments(config, user),
      loadStudentWeeklySchedule(config, user),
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

    if (scheduleResult.ok) {
      weeklySchedule = scheduleResult.items;
    } else {
      scheduleFailed = true;
    }
  }

  const now = new Date();
  const [
    currentYear,
    currentMonth,
    currentDay,
  ] = lagosDateKey(now).split('-')
    .map(Number);
  const today = new Date(Date.UTC(
    currentYear,
    currentMonth - 1,
    currentDay,
  ));
  today.setUTCHours(12, 0, 0, 0);
  const mondayOffset = (today.getUTCDay() + 6) % 7;
  const monday = new Date(today);
  monday.setUTCDate(today.getUTCDate() - mondayOffset);
  const weekDays = Array.from({
    length: 5,
  }, (_, index) => {
    const date = new Date(
      monday.getTime() + index * 24 * 60 * 60 * 1000,
    );

    return {
      ...formatLagosDay(date.toISOString()),
      isToday: mondayOffset === index,
      weekday: new Intl.DateTimeFormat('en', {
        timeZone: 'Africa/Lagos',
        weekday: 'short',
      }).format(date),
    };
  });

  return (
    <StudentPageFrame route="classroom">
      <main className="app-screen classroom-screen">
        <p className="page-kicker">
          {user?.department || 'Your weekly schedule'}
          {user?.level ? ` · ${user.level} level` : ''}
        </p>
        <h1 className="route-heading">Your classroom</h1>

        <section aria-label="This week" className="class-week-card">
          <div className="class-week-heading">
            <div>
              <p className="page-eyebrow">{formatLagosLongDate(new Date())}</p>
              <h2>This week</h2>
            </div>
            <CalendarDays aria-hidden="true" />
          </div>
          <div className="class-week-days">
            {weekDays.map((day, index) => (
              <div
                aria-current={day.isToday ? 'date' : undefined}
                className={day.isToday ? 'active' : ''}
                key={`${day.day}-${index}`}
              >
                <span>{day.isToday ? 'TODAY' : day.weekday}</span>
                <strong>{day.day}</strong>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="weekly-timetable-heading"
          className="class-section"
        >
          <p className="page-eyebrow">REPEATS WEEKLY</p>
          <h2 id="weekly-timetable-heading">Weekly timetable</h2>
          {!user ? (
            <p className="location-state">
              Sign in with a student account to see your timetable.
            </p>
          ) : !config ? (
            <p className="location-state">
              Timetables are not available yet. Your school has not connected
              the classroom service.
            </p>
          ) : !hasScope ? (
            <p className="location-state">
              Your account is missing department or level details.
            </p>
          ) : scheduleFailed ? (
            <p className="location-state">
              Your timetable is unavailable right now. Try again shortly.
            </p>
          ) : weeklySchedule.length === 0 ? (
            <p className="location-state">
              Your class governor has not uploaded a weekly timetable yet.
            </p>
          ) : (
            <div className="grid gap-3">
              {WEEKDAY_NAMES.map((day, index) => {
                const dayEntries = weeklySchedule.filter((entry) => {
                  return entry.dayOfWeek === index + 1;
                });

                if (dayEntries.length === 0) {
                  return null;
                }

                return (
                  <section
                    aria-label={`${day} classes`}
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                    key={day}
                  >
                    <h3 className="font-semibold">{day}</h3>
                    <div className="mt-3 grid gap-3">
                      {dayEntries.map((entry, entryIndex) => (
                        <article
                          className="grid gap-1 border-t border-[var(--color-border)] pt-3"
                          key={`${day}-${entry.startTime}-${entry.courseCode}-${entryIndex}`}
                        >
                          <div className="flex flex-wrap justify-between gap-2">
                            <strong className="text-sm">
                              {entry.courseCode} · {entry.courseTitle}
                            </strong>
                            <span className="text-sm text-[var(--color-muted)]">
                              {entry.startTime}
                              {entry.endTime ? `–${entry.endTime}` : ''}
                            </span>
                          </div>
                          <p className="text-sm text-[var(--color-muted)]">
                            {entry.venue}
                          </p>
                          {entry.notes ? (
                            <p className="text-sm text-[var(--color-muted)]">
                              {entry.notes}
                            </p>
                          ) : null}
                        </article>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </section>

        <section aria-labelledby="class-updates-heading" className="class-section">
          <p className="page-eyebrow">
            CLASS POSTS · {classUpdates.length} {classUpdates.length === 1 ? 'CLASS' : 'CLASSES'}
          </p>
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
    </StudentPageFrame>
  );
}
