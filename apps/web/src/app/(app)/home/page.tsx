import Link from 'next/link';
import {
  BookOpen,
  Bookmark,
  FlaskConical,
  MapPin,
} from 'lucide-react';
import {
  HomeLocationLine,
} from '@/components/home/home-location-line';
import {
  getSession,
} from '@/lib/auth/session';
import {
  formatLagosDateTime,
  formatLagosDay,
  formatLagosTime,
} from '@/lib/format-date';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  eventLocationLabel,
  loadStudentAnnouncements,
  loadStudentEvents,
  type StudentAnnouncement,
  type StudentEvent,
} from '@/lib/student/content';
import {
  loadStudentBookmarks,
  type StudentBookmark,
} from '@/lib/student/bookmarks';
import {
  findLibraryPlace,
  groupCategories,
  type PlaceCategorySummary,
  type StudentPlace,
} from '@/lib/student/place-data';
import {
  loadStudentPlaces,
  studentPlacesFromData,
} from '@/lib/student/places';

export default async function HomePage() {
  const session = await getSession();
  const config = getSupabaseAdminConfig();
  const user = session?.user.role === 'student'
    ? session.user
    : null;
  const schoolId = user?.schoolId ?? null;
  let places: StudentPlace[] = [];
  let categories: PlaceCategorySummary[] = [];
  let announcements: StudentAnnouncement[] = [];
  let events: StudentEvent[] = [];
  let bookmarks: StudentBookmark[] = [];
  let placesFailed = false;
  let announcementsFailed = false;
  let eventsFailed = false;
  let bookmarksFailed = false;

  if (config && schoolId && user) {
    const results = await Promise.all([
      loadStudentPlaces(config, schoolId),
      loadStudentAnnouncements(config, user),
      loadStudentEvents(config, user),
      loadStudentBookmarks(config, schoolId, user.id),
    ]);
    const [placesResult, announcementsResult, eventsResult, bookmarksResult] =
      results;

    if (placesResult.ok) {
      places = studentPlacesFromData(placesResult.data);
      categories = groupCategories(placesResult.data.locations);
    } else {
      placesFailed = true;
    }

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

    if (bookmarksResult.ok) {
      bookmarks = bookmarksResult.bookmarks;
    } else {
      bookmarksFailed = true;
    }
  }

  const library = findLibraryPlace(places);
  const libraryHref = library
    ? `/location/${library.id}`
    : '/search?query=library';
  const shortcuts = [
    {
      label: 'Near me',
      href: '/near-me',
      Icon: MapPin,
    },
    {
      label: 'Library',
      href: libraryHref,
      Icon: BookOpen,
    },
    {
      label: 'Labs',
      href: '/labs',
      Icon: FlaskConical,
    },
    {
      label: 'Saved',
      href: '/bookmarks',
      Icon: Bookmark,
    },
  ];

  return (
    <main className="home-screen">
      <h1 className="sr-only">Home</h1>
      <HomeLocationLine schoolName={user?.school ?? ''} />

      <section aria-labelledby="go-somewhere-heading" className="shortcuts">
        <h2 id="go-somewhere-heading">Go somewhere</h2>
        <div className="shortcut-grid">
          {shortcuts.map(({
            label, href, Icon,
          }) => (
            <Link className="shortcut" href={href} key={label}>
              <span className="shortcut-icon">
                <Icon aria-hidden="true" />
              </span>
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="categories-heading"
        className="saved-section home-categories"
      >
        <div className="section-heading">
          <h2 id="categories-heading">Categories</h2>
          <Link href="/search">VIEW ALL</Link>
        </div>
        {categories.length > 0 ? (
          <div className="category-grid">
            {categories.map((category) => (
              <Link
                className="category-card"
                href={`/search?query=${encodeURIComponent(category.name)}`}
                key={category.name}
              >
                <strong>{category.name}</strong>
                <span>
                  {category.count}{' '}
                  {category.count === 1 ? 'place' : 'places'}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p>
            {placesFailed
              ? 'Campus categories are unavailable right now.'
              : 'Your school has not added campus categories yet.'}
          </p>
        )}
      </section>

      <section aria-labelledby="events-heading" className="saved-section">
        <div className="section-heading">
          <h2 id="events-heading">Events</h2>
          <Link href="/events">VIEW ALL</Link>
        </div>
        {eventsFailed ? (
          <p>Events are unavailable right now.</p>
        ) : events.length === 0 ? (
          <p>No events have been posted for your school yet.</p>
        ) : (
          <div className="event-list home-feed-list">
            {events.slice(0, 2)
              .map((event) => {
                const day = formatLagosDay(event.startsAt);
                const locationLabel = eventLocationLabel(event);

                return (
                  <article className="event-row" key={event.id}>
                    <time className="event-date" dateTime={day.dateTime}>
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
                    </div>
                  </article>
                );
              })}
          </div>
        )}
      </section>

      <section
        aria-labelledby="announcements-heading"
        className="saved-section"
      >
        <div className="section-heading">
          <h2 id="announcements-heading">Announcements</h2>
          <Link href="/announcements">VIEW ALL</Link>
        </div>
        {announcementsFailed ? (
          <p>Announcements are unavailable right now.</p>
        ) : announcements.length === 0 ? (
          <p>No announcements have been posted yet.</p>
        ) : (
          <div className="announcement-list home-feed-list">
            {announcements.slice(0, 2)
              .map((announcement) => {
                return (
                  <article
                    className="announcement-card"
                    key={announcement.id}
                  >
                    <h2>{announcement.title}</h2>
                    <p className="announcement-author">
                      {announcement.author}
                    </p>
                    <time
                      className="announcement-date"
                      dateTime={announcement.createdAt}
                    >
                      {formatLagosDateTime(announcement.createdAt)}
                    </time>
                    <div className="announcement-copy">
                      <p>{announcement.body}</p>
                    </div>
                  </article>
                );
              })}
          </div>
        )}
      </section>

      <section aria-labelledby="saved-heading" className="saved-section">
        <h2 id="saved-heading">Saved places</h2>
        {bookmarksFailed ? (
          <p>Saved places are unavailable right now.</p>
        ) : bookmarks.length === 0 ? (
          <p>Your saved campus places will appear here.</p>
        ) : (
          <div className="bookmark-list home-feed-list">
            {bookmarks.slice(0, 3)
              .map((bookmark) => {
                return (
                  <Link
                    className="bookmark-row"
                    href={bookmark.href}
                    key={bookmark.placeId}
                  >
                    <span
                      aria-hidden="true"
                      className="bookmark-thumbnail"
                    />
                    <span className="bookmark-copy">
                      <strong>{bookmark.name}</strong>
                      <span>{bookmark.details}</span>
                    </span>
                    <Bookmark
                      aria-hidden="true"
                      className="bookmark-mark"
                      fill="currentColor"
                    />
                  </Link>
                );
              })}
          </div>
        )}
        <Link className="add-place-button" href="/search">
          ADD A PLACE
        </Link>
      </section>
    </main>
  );
}
