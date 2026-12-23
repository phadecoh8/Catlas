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
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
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
  const schoolId = session?.user.role === 'student'
    ? session.user.schoolId
    : null;
  let places: StudentPlace[] = [];
  let categories: PlaceCategorySummary[] = [];

  if (config && schoolId) {
    const result = await loadStudentPlaces(config, schoolId);

    if (result.ok) {
      places = studentPlacesFromData(result.data);
      categories = groupCategories(result.data.locations);
    }
  }

  const buildings = places
    .filter((place) => {
      return place.kind === 'building';
    })
    .map((place) => {
      return {
        id: place.id,
        name: place.name,
        lat: place.lat,
        lng: place.lng,
      };
    });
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
      <HomeLocationLine buildings={buildings} />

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
          <p>Your school has not added campus categories yet.</p>
        )}
      </section>

      <section aria-labelledby="events-heading" className="saved-section">
        <div className="section-heading">
          <h2 id="events-heading">Events</h2>
          <Link href="/events">VIEW ALL</Link>
        </div>
        <p>Upcoming campus events will appear here.</p>
      </section>

      <section
        aria-labelledby="announcements-heading"
        className="saved-section"
      >
        <div className="section-heading">
          <h2 id="announcements-heading">Announcements</h2>
          <Link href="/announcements">VIEW ALL</Link>
        </div>
        <p>Campus announcements will appear here.</p>
      </section>

      <section aria-labelledby="saved-heading" className="saved-section">
        <h2 id="saved-heading">Saved places</h2>
        <p>Your saved campus places will appear here.</p>
        <Link className="add-place-button" href="/search">
          ADD A PLACE
        </Link>
      </section>
    </main>
  );
}
