import Link from 'next/link';
import {
  ArrowLeft,
} from 'lucide-react';
import {
  formatLagosDateTime,
} from '@/lib/format-date';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  loadStudentAnnouncements,
  type StudentAnnouncement,
} from '@/lib/student/content';

export const dynamic = 'force-dynamic';

function paragraphsFor(body: string): string[] {
  const paragraphs = body.split(/\n+/)
    .map((paragraph) => {
      return paragraph.trim();
    })
    .filter(Boolean);

  return paragraphs.length > 0 ? paragraphs : [body];
}

export default async function AnnouncementsPage() {
  const session = await getSession();
  const config = getSupabaseAdminConfig();
  let announcements: StudentAnnouncement[] = [];
  let loadFailed = false;

  if (config && session?.user.role === 'student') {
    const result = await loadStudentAnnouncements(config, session.user);

    if (result.ok) {
      announcements = result.items;
    } else {
      loadFailed = true;
    }
  }

  return (
    <main className="app-screen information-screen announcements-page">
      <div className="detail-page-title">
        <Link aria-label="Back to home" href="/home">
          <ArrowLeft aria-hidden="true" />
        </Link>
        <h1>Announcements</h1>
      </div>

      <p className="announcements-subtitle">
        The latest from your school, faculty and department
      </p>

      {loadFailed ? (
        <p className="location-state">
          Announcements are unavailable right now. Try again shortly.
        </p>
      ) : announcements.length === 0 ? (
        <p className="location-state">
          No announcements have been posted yet.
        </p>
      ) : (
        <section
          aria-label="Announcements"
          className="announcement-list"
        >
          {announcements.map((announcement) => {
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
                  {paragraphsFor(announcement.body).map((paragraph, index) => {
                    return (
                      <p key={`${announcement.id}-${index}`}>
                        {paragraph}
                      </p>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
