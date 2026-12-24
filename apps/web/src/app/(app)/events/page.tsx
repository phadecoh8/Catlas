import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  formatLagosDay,
  formatLagosDateTime,
  formatLagosTime,
} from '@/lib/format-date';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  eventLocationLabel,
  loadStudentEvents,
  type StudentEvent,
} from '@/lib/student/content';

export const dynamic = 'force-dynamic';

export default async function EventsPage() {
  const session = await getSession();
  const config = getSupabaseAdminConfig();
  let events: StudentEvent[] = [];
  let loadFailed = false;

  if (config && session?.user.role === 'student') {
    const result = await loadStudentEvents(config, session.user);

    if (result.ok) {
      events = result.items;
    } else {
      loadFailed = true;
    }
  }

  return (
    <main className="app-screen information-screen events-page">
      <div className="detail-page-title">
        <AppBackLink
          href="/home"
          label="Back to home"
        />
        <h1>Events</h1>
      </div>

      <section aria-labelledby="events-heading" className="events-section">
        <div className="events-section-heading">
          <h2 id="events-heading">Around campus</h2>
          <span>ALL EVENTS</span>
        </div>
        {loadFailed ? (
          <p className="location-state">
            Events are unavailable right now. Try again shortly.
          </p>
        ) : events.length === 0 ? (
          <p className="location-state">
            No events have been posted for your school yet.
          </p>
        ) : (
          <div className="event-list">
            {events.map((event) => {
              const day = formatLagosDay(event.startsAt);
              const locationLabel = eventLocationLabel(event);

              return (
                <article className="event-row" key={event.id}>
                  <time
                    className="event-date"
                    dateTime={day.dateTime}
                  >
                    <strong>{day.day}</strong>
                    <span>{day.month}</span>
                  </time>
                  <div className="event-copy">
                    {event.bannerUrl ? (
                      <img
                        alt={`${event.title} banner`}
                        className="event-banner"
                        loading="lazy"
                        src={event.bannerUrl}
                      />
                    ) : null}
                    <h3>{event.title}</h3>
                    {locationLabel ? (
                      <p className="event-location">{locationLabel}</p>
                    ) : null}
                    {event.venue ? <p>{event.venue}</p> : null}
                    <p>
                      {formatLagosTime(event.startsAt)}
                      {event.endsAt
                        ? ` - ${formatLagosTime(event.endsAt)}`
                        : ''}
                    </p>
                    {event.description ? (
                      <p>{event.description}</p>
                    ) : null}
                    <p className="text-xs text-[var(--color-muted)]">
                      Posted by {event.author} for{' '}
                      {formatLagosDateTime(event.startsAt)}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
