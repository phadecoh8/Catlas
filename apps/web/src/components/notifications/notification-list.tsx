'use client';

import Link from 'next/link';
import {
  Bell,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Megaphone,
  Presentation,
  type LucideIcon,
} from 'lucide-react';
import {
  useStudentNotifications,
} from '@/components/notifications/notifications-provider';
import {
  formatLagosDateTime,
} from '@/lib/format-date';
import type {
  StudentNotificationKind,
} from '@/lib/student/notifications';

const KIND_ICONS: Record<StudentNotificationKind, LucideIcon> = {
  announcement: Megaphone,
  event: CalendarDays,
  class_update: Presentation,
  assignment: ClipboardList,
  reminder: Bell,
};

export function NotificationList() {
  const {
    items,
    unreadCount,
    isClearing,
    isMarkingAll,
    errorMessage,
    markRead,
    markAllAsRead,
    clearNotifications,
  } = useStudentNotifications();
  const isBusy = isClearing || isMarkingAll;

  return (
    <section aria-labelledby="notifications-heading">
      <div className="notifications-section-heading">
        <h2 id="notifications-heading">Updates for you</h2>
        <span>{unreadCount} UNREAD</span>
      </div>
      {items.length > 0 ? (
        <div className="notifications-toolbar">
          <button
            className="notifications-mark-all"
            disabled={unreadCount === 0 || isBusy}
            onClick={() => void markAllAsRead()}
            type="button"
          >
            {isMarkingAll ? 'Marking...' : 'Mark all as read'}
          </button>
          <button
            className="notifications-mark-all"
            disabled={isBusy}
            onClick={() => void clearNotifications()}
            type="button"
          >
            {isClearing ? 'Clearing...' : 'Clear notifications'}
          </button>
        </div>
      ) : null}
      {errorMessage ? (
        <p className="notifications-error" role="alert">
          {errorMessage}
        </p>
      ) : null}
      {items.length === 0 ? (
        <p className="notifications-empty">
          No notifications yet. Class updates, announcements, assignments and
          reminders will appear here.
        </p>
      ) : (
        <div className="notification-list">
          {items.map((item) => {
            const Icon = KIND_ICONS[item.kind];

            return (
              <Link
                className={
                  item.unread
                    ? 'notification-row notification-row-unread'
                    : 'notification-row'
                }
                href={item.href}
                key={item.key}
                onClick={() => void markRead(item.key)}
              >
                <span className="notification-icon">
                  <Icon aria-hidden="true" />
                </span>
                <span className="notification-copy">
                  <strong>{item.title}</strong>
                  <span>{item.description}</span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="notification-chevron"
                />
                <time
                  className="notification-time"
                  dateTime={item.timestamp}
                >
                  {formatLagosDateTime(item.timestamp)}
                </time>
                {item.unread ? (
                  <span
                    aria-label="Unread"
                    className="notification-unread-dot"
                  />
                ) : null}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
