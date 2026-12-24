'use client';

import Link from 'next/link';
import {
  Bell,
} from 'lucide-react';
import {
  useStudentNotifications,
} from '@/components/notifications/notifications-provider';

export function NotificationBell() {
  const {
    unreadCount,
  } = useStudentNotifications();
  const label = unreadCount > 0
    ? `Notifications, ${unreadCount} unread`
    : 'Notifications';

  return (
    <Link
      aria-label={label}
      className="app-notification-link"
      href="/notifications"
    >
      <Bell aria-hidden="true" />
      {unreadCount > 0 ? (
        <span aria-hidden="true" className="app-notification-badge">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      ) : null}
    </Link>
  );
}
