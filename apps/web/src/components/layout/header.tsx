import Link from 'next/link';
import {
  Bell,
  Settings,
  UserRound,
} from 'lucide-react';
import {
  connection,
} from 'next/server';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  getSession,
} from '@/lib/auth/session';
import {
  loadStudentUnreadNotificationCount,
} from '@/lib/student/notifications';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

function getGreeting() {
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

export async function AppHeader() {
  await connection();
  const session = await getSession();
  const greeting = getGreeting();
  const nameParts = session?.user.name?.trim().split(/\s+/) ?? [];
  const surname = nameParts.at(-1) || 'there';
  const config = getSupabaseAdminConfig();
  let unreadNotifications = 0;

  if (
    config
    && session?.user.role === 'student'
    && session.user.schoolId
  ) {
    try {
      unreadNotifications = await loadStudentUnreadNotificationCount(
        config,
        session.user,
      );
    } catch {
      unreadNotifications = 0;
    }
  }

  return (
    <header className="app-global-header">
      <Link aria-label="Catlas home" className="app-brand" href="/home">
        <CatlasLogo className="app-brand-logo" />
        <span>Catlas</span>
      </Link>
      <nav aria-label="Account navigation" className="app-header-actions">
        <span className="app-greeting">
          {greeting}, {surname}
        </span>
        <Link aria-label="Settings" href="/settings">
          <Settings aria-hidden="true" />
        </Link>
        <Link
          aria-label={
            unreadNotifications > 0
              ? `Notifications, ${unreadNotifications} unread`
              : 'Notifications'
          }
          className="app-notification-link"
          href="/notifications"
        >
          <Bell aria-hidden="true" />
          {unreadNotifications > 0 ? (
            <span aria-hidden="true" className="app-notification-badge">
              {unreadNotifications > 9 ? '9+' : unreadNotifications}
            </span>
          ) : null}
        </Link>
        <Link
          aria-label="Your account"
          className="app-profile-link"
          href="/settings/account"
        >
          {session?.user.avatarUrl ? (
            <img
              alt=""
              className="app-profile-avatar"
              src={session.user.avatarUrl}
            />
          ) : (
            <UserRound aria-hidden="true" />
          )}
        </Link>
      </nav>
    </header>
  );
}
