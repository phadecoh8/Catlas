import Link from 'next/link';
import {
  ArrowLeft,
} from 'lucide-react';
import {
  NotificationList,
} from '@/components/notifications/notification-list';
import {
  getSession,
} from '@/lib/auth/session';
import {
  loadStudentNotifications,
} from '@/lib/student/notifications';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const session = await getSession();
  const config = getSupabaseAdminConfig();
  const {
    user,
  } = session ?? {
    user: null,
  };
  const student = user?.role === 'student' ? user : null;
  let notifications: Awaited<ReturnType<typeof loadStudentNotifications>> =
    {
      ok: false,
      error: 'missing_scope',
    };

  if (config && student && student.schoolId) {
    notifications = await loadStudentNotifications(config, student);
  }

  return (
    <main className="app-screen information-screen notifications-page">
      <div className="detail-page-title">
        <Link aria-label="Back to home" href="/home">
          <ArrowLeft aria-hidden="true" />
        </Link>
        <h1>Notifications</h1>
      </div>

      {!student ? (
        <section className="location-state">
          <h2>Sign in to see notifications</h2>
          <p>
            Use a student account to see updates for your department and level.
          </p>
        </section>
      ) : null}

      {student && !config ? (
        <section className="location-state">
          <h2>Notifications are unavailable</h2>
          <p>Your school has not connected the notification service yet.</p>
        </section>
      ) : null}

      {student && config && notifications.ok ? (
        <NotificationList
          initialItems={notifications.items}
          initialUnreadCount={notifications.unreadCount}
        />
      ) : null}

      {student && config && !notifications.ok
        && notifications.error === 'missing_scope' ? (
          <section className="location-state">
            <h2>Account scope is incomplete</h2>
            <p>Your account is missing school details.</p>
          </section>
        ) : null}

      {student && config && !notifications.ok
        && notifications.error !== 'missing_scope' ? (
          <section className="location-state">
            <h2>Notifications are unavailable right now</h2>
            <p>Try again shortly.</p>
          </section>
        ) : null}
    </main>
  );
}
