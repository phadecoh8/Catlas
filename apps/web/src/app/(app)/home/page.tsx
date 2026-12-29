import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  BookOpen,
  CalendarDays,
  Compass,
  MapPin,
  Megaphone,
  Search,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react';
import {
  StudentPageFrame,
} from '@/components/layout/student-page-frame';
import {
  HomeLocationLine,
} from '@/components/home/home-location-line';
import {
  HomeImagePreloader,
} from '@/components/home/home-image-preloader';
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
  loadCampusCoordinates,
} from '@/lib/student/places';
import {
  eventLocationLabel,
  hasClassScope,
  loadStudentClassUpdates,
  loadStudentWeeklySchedule,
  loadStudentAnnouncements,
  loadStudentEvents,
  type StudentClassUpdate,
  type StudentAnnouncement,
  type StudentEvent,
} from '@/lib/student/content';
import {
  getUpcomingWeeklyClass,
  type WeeklyScheduleEntry,
} from '@/lib/weekly-schedule';

function getGreeting(): string {
  const hour = Number(new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    hourCycle: 'h23',
    timeZone: 'Africa/Lagos',
  }).format(new Date()));

  if (hour >= 5 && hour < 12) {
    return 'Good morning';
  }

  if (hour >= 12 && hour < 17) {
    return 'Good afternoon';
  }

  return 'Good evening';
}

export default async function HomePage() {
  const session = await getSession();
  const config = getSupabaseAdminConfig();
  const user = session?.user.role === 'student'
    ? session.user
    : null;
  const schoolId = user?.schoolId ?? null;
  let announcements: StudentAnnouncement[] = [];
  let events: StudentEvent[] = [];
  let classUpdates: StudentClassUpdate[] = [];
  let weeklySchedule: WeeklyScheduleEntry[] = [];
  let campusCoordinates: Array<{
    lat: number;
    lng: number;
  }> = [];
  let announcementsFailed = false;
  let eventsFailed = false;
  let classesFailed = false;

  if (config && schoolId && user) {
    const results = await Promise.all([
      loadStudentAnnouncements(config, user),
      loadStudentEvents(config, user, true),
      hasClassScope(user)
        ? loadStudentClassUpdates(config, user)
        : Promise.resolve(null),
      hasClassScope(user)
        ? loadStudentWeeklySchedule(config, user)
        : Promise.resolve(null),
      loadCampusCoordinates(config, schoolId),
    ]);
    const [
      announcementsResult,
      eventsResult,
      classesResult,
      scheduleResult,
      placesResult,
    ] = results;

    if (announcementsResult.ok) {
      announcements = announcementsResult.items;
    } else {
      announcementsFailed = true;
    }

    if (eventsResult.ok) {
      events = eventsResult.items;
    } else {
      eventsFailed = true;
    }

    if (classesResult?.ok) {
      classUpdates = classesResult.items;
    } else if (classesResult) {
      classesFailed = true;
    }

    if (scheduleResult?.ok) {
      weeklySchedule = scheduleResult.items;
    } else if (scheduleResult) {
      classesFailed = true;
    }

    if (placesResult.ok) {
      campusCoordinates = placesResult.coordinates;
    }
  }

  const nextPostedClass = classUpdates
    .filter((item) => (
      item.status !== 'cancelled'
      && new Date(item.startsAt).getTime() >= Date.now()
    ))
    .sort((first, second) => (
      new Date(first.startsAt).getTime()
      - new Date(second.startsAt).getTime()
    ))[0];
  const nextWeeklyClass = getUpcomingWeeklyClass(
    weeklySchedule,
    new Date(),
  );
  const nextClass = nextWeeklyClass
    && (
      !nextPostedClass
      || Date.parse(nextWeeklyClass.startsAt)
        < Date.parse(nextPostedClass.startsAt)
    )
    ? {
      courseCode: nextWeeklyClass.entry.courseCode,
      courseTitle: nextWeeklyClass.entry.courseTitle,
      startsAt: nextWeeklyClass.startsAt,
      venue: nextWeeklyClass.entry.venue,
      locationId: null,
      source: 'weekly',
    }
    : nextPostedClass
      ? {
        ...nextPostedClass,
        source: 'posted',
      }
      : null;
  const now = Date.now();
  const featuredEvent = events
    .filter((event) => Date.parse(event.startsAt) >= now)
    .sort((first, second) => {
      return Date.parse(first.startsAt) - Date.parse(second.startsAt);
    })[0];
  const featuredAnnouncement = [...announcements]
    .sort((first, second) => {
      return Date.parse(second.createdAt) - Date.parse(first.createdAt);
    })[0];
  const firstName = user?.name.trim().split(/\s+/)[0] || 'there';
  const greeting = getGreeting();

  return (
    <StudentPageFrame route="home">
      <main className="app-screen home-screen">
        <HomeImagePreloader />
        <header className="home-hero">
          <div className="home-hero-copy">
            <p>{greeting}, {firstName}</p>
            <h1>Find your way around.</h1>
          </div>
          <HomeLocationLine
            campusCoordinates={campusCoordinates}
            schoolName={user?.school ?? ''}
          />
        </header>

        <form action="/search" className="home-search" method="get">
          <Search aria-hidden="true" />
          <input
            aria-label="Search campus places"
            name="query"
            placeholder="Where are you going?"
            type="search"
          />
          <button aria-label="Open search filters" type="submit">
            <SlidersHorizontal aria-hidden="true" />
          </button>
        </form>

        <section aria-labelledby="explore-heading" className="home-explore">
          <p className="page-eyebrow">EXPLORE CAMPUS</p>
          <h2 id="explore-heading">What are you looking for?</h2>
          <div className="home-explore-grid">
            {[
              {
                label: 'Faculties',
                href: '/faculties',
                Icon: Building2,
                tone: 'coral',
              },
              {
                label: 'Classrooms',
                href: '/classrooms',
                Icon: BookOpen,
                tone: 'blue',
              },
              {
                label: 'Offices',
                href: '/search?query=office',
                Icon: UserRound,
                tone: 'purple',
              },
              {
                label: 'Essentials',
                href: '/search?query=essential',
                Icon: Compass,
                tone: 'green',
              },
            ].map(({
              label, href, Icon, tone,
            }) => (
              <Link
                className="home-explore-card"
                href={href}
                key={label}
              >
                <span className={`home-explore-icon ${tone}`}>
                  <Icon aria-hidden="true" />
                </span>
                <strong>{label}</strong>
                <ArrowRight aria-hidden="true" className="home-explore-arrow" />
              </Link>
            ))}
          </div>
        </section>

        <section aria-labelledby="next-class-heading" className="home-next-class">
          <div className="section-heading">
            <div>
              <p className="page-eyebrow">UP NEXT</p>
              <h2 id="next-class-heading">Your next class</h2>
            </div>
            <Link href="/classroom">
              Full timetable <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          {nextClass ? (
            <article className="home-next-class-card">
              <time dateTime={nextClass.startsAt}>
                <strong>{formatLagosTime(nextClass.startsAt)}</strong>
              </time>
              <div>
                <span className="home-next-class-status">
                  {nextClass.source === 'weekly'
                    ? 'Weekly timetable'
                    : 'Starts soon'}
                </span>
                <h3>{nextClass.courseCode} · {nextClass.courseTitle}</h3>
                <p><MapPin aria-hidden="true" />{nextClass.venue}</p>
              </div>
              {nextClass.locationId ? (
                <Link href={`/navigate/${nextClass.locationId}`}>
                  <MapPin aria-hidden="true" /> Route
                </Link>
              ) : null}
            </article>
          ) : (
            <div className="home-next-class-card empty">
              <span aria-hidden="true" className="home-next-class-icon">
                <BookOpen />
              </span>
              <div>
                <h3>{classesFailed ? 'Classes are unavailable' : 'No upcoming class'}</h3>
                <p>
                  {classesFailed
                    ? 'Check your timetable again shortly.'
                    : 'Your next class will appear here when it is scheduled.'}
                </p>
              </div>
            </div>
          )}
        </section>

        <div className="home-updates-grid">
          <section
            aria-labelledby="events-heading"
            className="saved-section home-update-section"
          >
            <div className="section-heading">
              <h2 id="events-heading">Events</h2>
              <Link href="/events">VIEW ALL</Link>
            </div>
            {eventsFailed ? (
              <p>Events are unavailable right now.</p>
            ) : !featuredEvent ? (
              <p>No upcoming events have been posted for your school yet.</p>
            ) : (
              <Link className="home-update-card" href="/events">
                <span className="home-update-media">
                  {featuredEvent.bannerUrl ? (
                    <img
                      alt={`${featuredEvent.title} banner`}
                      loading="lazy"
                      src={featuredEvent.bannerUrl}
                    />
                  ) : (
                    <span className="home-update-placeholder event">
                      <CalendarDays aria-hidden="true" />
                    </span>
                  )}
                  <span className="home-update-badge">UP NEXT</span>
                </span>
                <span className="home-update-copy">
                  <span className="home-update-meta">
                    <CalendarDays aria-hidden="true" />
                    {formatLagosDateTime(featuredEvent.startsAt)}
                  </span>
                  <strong>{featuredEvent.title}</strong>
                  {eventLocationLabel(featuredEvent) ? (
                    <span>{eventLocationLabel(featuredEvent)}</span>
                  ) : null}
                  {featuredEvent.venue ? (
                    <span>{featuredEvent.venue}</span>
                  ) : null}
                  <span className="home-update-link">
                    Event details <ArrowRight aria-hidden="true" />
                  </span>
                </span>
              </Link>
            )}
          </section>

          <section
            aria-labelledby="announcements-heading"
            className="saved-section home-update-section"
          >
            <div className="section-heading">
              <h2 id="announcements-heading">Announcements</h2>
              <Link href="/announcements">VIEW ALL</Link>
            </div>
            {announcementsFailed ? (
              <p>Announcements are unavailable right now.</p>
            ) : !featuredAnnouncement ? (
              <p>No announcements have been posted yet.</p>
            ) : (
              <Link className="home-update-card" href="/announcements">
                <span className="home-update-media">
                  {featuredAnnouncement.bannerUrl ? (
                    <img
                      alt={`${featuredAnnouncement.title} banner`}
                      loading="lazy"
                      src={featuredAnnouncement.bannerUrl}
                    />
                  ) : (
                    <span className="home-update-placeholder announcement">
                      <Megaphone aria-hidden="true" />
                    </span>
                  )}
                  <span className="home-update-badge">LATEST NOTICE</span>
                </span>
                <span className="home-update-copy">
                  <span className="home-update-meta">
                    <Megaphone aria-hidden="true" />
                    {formatLagosDateTime(featuredAnnouncement.createdAt)}
                  </span>
                  <strong>{featuredAnnouncement.title}</strong>
                  <span className="home-update-description">
                    {featuredAnnouncement.body}
                  </span>
                  <span className="home-update-link">
                    Read announcement <ArrowRight aria-hidden="true" />
                  </span>
                </span>
              </Link>
            )}
          </section>
        </div>

      </main>
    </StudentPageFrame>
  );
}
