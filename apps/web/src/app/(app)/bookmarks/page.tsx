import Link from 'next/link';
import {
  Bookmark,
} from 'lucide-react';
import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  loadStudentBookmarks,
  type StudentBookmark,
} from '@/lib/student/bookmarks';

export const dynamic = 'force-dynamic';

function EmptyBookmarks() {
  return (
    <section className="bookmarks-empty">
      <div aria-hidden="true" className="bookmarks-empty-avatar">
        cat
      </div>
      <h2>No saved places yet</h2>
      <p>
        Save a place to find it quickly next time you are heading across campus.
      </p>
      <Link className="bookmarks-add-button" href="/search">
        ADD BOOKMARKS
      </Link>
    </section>
  );
}

export default async function BookmarksPage() {
  const session = await getSession();
  const config = getSupabaseAdminConfig();
  let bookmarks: StudentBookmark[] = [];
  let loadFailed = false;

  if (
    config
    && session?.user.role === 'student'
    && session.user.schoolId
  ) {
    const result = await loadStudentBookmarks(
      config,
      session.user.schoolId,
      session.user.id,
    );

    if (result.ok) {
      bookmarks = result.bookmarks;
    } else {
      loadFailed = true;
    }
  }

  return (
    <main className="app-screen information-screen bookmarks-page">
      <div className="detail-page-title">
        <AppBackLink
          href="/home"
          label="Back to home"
        />
        <h1>Bookmarks</h1>
      </div>

      {loadFailed ? (
        <section className="bookmarks-empty">
          <h2>Saved places are unavailable right now</h2>
          <p>Try again shortly.</p>
        </section>
      ) : bookmarks.length === 0 ? (
        <EmptyBookmarks />
      ) : (
        <>
          <p className="bookmarks-subtitle">
            Your saved places, ready when you need them.
          </p>
          <section aria-label="Saved places" className="bookmark-list">
            {bookmarks.map((bookmark) => {
              return (
                <Link
                  className="bookmark-row"
                  href={bookmark.href}
                  key={bookmark.placeId}
                >
                  <span aria-hidden="true" className="bookmark-thumbnail" />
                  <span className="bookmark-copy">
                    <strong>{bookmark.name}</strong>
                    <span>{bookmark.details}</span>
                  </span>
                  <Bookmark
                    aria-label="Bookmarked"
                    className="bookmark-mark"
                    fill="currentColor"
                  />
                </Link>
              );
            })}
          </section>
        </>
      )}
    </main>
  );
}
