import Link from 'next/link';
import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  ClipboardList,
  MapPin,
} from 'lucide-react';
import {
  getSession,
} from '@/lib/auth/session';
import {
  formatLagosDateTime,
} from '@/lib/format-date';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  hasClassScope,
  loadStudentAssignments,
  type StudentAssignment,
} from '@/lib/student/content';

export const dynamic = 'force-dynamic';

function isPastDeadline(deadlineAt: string): boolean {
  const deadline = Date.parse(deadlineAt);

  return Number.isFinite(deadline) && deadline < Date.now();
}

export default async function AssignmentsPage() {
  const session = await getSession();
  const config = getSupabaseAdminConfig();
  const user = session?.user.role === 'student'
    ? session.user
    : null;
  let assignments: StudentAssignment[] = [];
  let loadFailed = false;
  const hasScope = user ? hasClassScope(user) : false;

  if (config && user && hasScope) {
    const result = await loadStudentAssignments(config, user);

    if (result.ok) {
      assignments = result.items;
    } else {
      loadFailed = true;
    }
  }

  return (
    <main className="app-screen information-screen assignments-page">
      <div className="detail-page-title">
        <AppBackLink
          href="/classroom"
          label="Back to classroom"
        />
        <h1>Assignments</h1>
      </div>

      {!user ? (
        <section className="location-state">
          <h2>Sign in to see assignments</h2>
          <p>
            Use a student account to see assignments for your department and
            level.
          </p>
        </section>
      ) : null}

      {user && !config ? (
        <section className="location-state">
          <h2>Assignments are unavailable</h2>
          <p>Your school has not connected the classroom service yet.</p>
        </section>
      ) : null}

      {user && config && !hasScope ? (
        <section className="location-state">
          <h2>Class scope is incomplete</h2>
          <p>Your account is missing department or level details.</p>
        </section>
      ) : null}

      {user && config && hasScope && loadFailed ? (
        <section className="location-state">
          <h2>Assignments are unavailable right now</h2>
          <p>Try again shortly.</p>
        </section>
      ) : null}

      {user && config && hasScope && !loadFailed
        && assignments.length === 0 ? (
          <section className="location-state">
            <h2>No assignments yet</h2>
            <p>
              No assignments have been posted for your department and level
              yet.
            </p>
          </section>
        ) : null}

      {user && config && hasScope && !loadFailed
        && assignments.length > 0 ? (
          <div className="assignment-card-list">
            {assignments.map((assignment) => {
              const past = isPastDeadline(assignment.deadlineAt);

              return (
                <article className="assignment-card" key={assignment.id}>
                  <div className="assignment-card-heading">
                    <span className="preference-icon blue">
                      <ClipboardList aria-hidden="true" />
                    </span>
                    <div>
                      <strong>{assignment.courseCode}</strong>
                      <h2>{assignment.title}</h2>
                    </div>
                  </div>
                  <p className="assignment-deadline">
                    <strong>Deadline:</strong>{' '}
                    {formatLagosDateTime(assignment.deadlineAt)}
                    {past ? ' · PAST DUE' : ''}
                  </p>
                  <p className="assignment-notes">
                    <strong>Submission:</strong>{' '}
                    {assignment.submissionMode === 'online'
                      ? 'Online'
                      : 'In school'}
                  </p>
                  {assignment.notes ? (
                    <p className="assignment-notes">{assignment.notes}</p>
                  ) : null}
                  {assignment.submissionMode === 'online' ? (
                    assignment.submissionDetails ? (
                      <p className="assignment-notes whitespace-pre-line">
                        {assignment.submissionDetails}
                      </p>
                    ) : (
                      <p className="assignment-notes">
                        Online submission details are not available yet.
                      </p>
                    )
                  ) : assignment.submissionLocationId ? (
                    <Link
                      className="outline-action"
                      href={`/location/${assignment.submissionLocationId}`}
                    >
                      <MapPin aria-hidden="true" />
                      VIEW SUBMISSION LOCATION
                    </Link>
                  ) : (
                    <p className="assignment-notes">
                      No submission place is linked yet.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        ) : null}
    </main>
  );
}
