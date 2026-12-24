'use client';

import Link from 'next/link';
import {
  useState,
} from 'react';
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
  formatLagosDateTime,
} from '@/lib/format-date';
import type {
  StudentNotification,
  StudentNotificationKind,
} from '@/lib/student/notifications';

const KIND_ICONS: Record<StudentNotificationKind, LucideIcon> = {
  announcement: Megaphone,
  event: CalendarDays,
  class_update: Presentation,
  assignment: ClipboardList,
  reminder: Bell,
};

type ReadResponse = {
  error?: {
    message?: string;
  };
};

export function NotificationList({
  initialItems,
  initialUnreadCount,
}: {
  initialItems: StudentNotification[];
  initialUnreadCount: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function markRead(body: {
    key?: string;
    all?: boolean;
  }) {
    const response = await fetch('/api/student/notifications/read', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {
      return null;
    });

    if (!response?.ok) {
      const result = (await response?.json()
        .catch(() => null)) as ReadResponse | null | undefined;

      setErrorMessage(
        result?.error?.message ?? 'We could not mark that as read.',
      );
      return false;
    }

    return true;
  }

  function markAllLocally() {
    setItems((current) => {
      return current.map((item) => {
        return {
          ...item,
          unread: false,
        };
      });
    });
    setUnreadCount(0);
  }

  async function handleOpen(item: StudentNotification) {
    if (!item.unread) {
      return;
    }

    setErrorMessage('');
    setItems((current) => {
      return current.map((draft) => {
        if (draft.key !== item.key) {
          return draft;
        }

        return {
          ...draft,
          unread: false,
        };
      });
    });
    setUnreadCount((current) => {
      return Math.max(0, current - 1);
    });
    await markRead({
      key: item.key,
    });
  }

  async function handleMarkAll() {
    if (unreadCount === 0 || isMarkingAll) {
      return;
    }

    setIsMarkingAll(true);
    setErrorMessage('');

    const ok = await markRead({
      all: true,
    });

    if (ok) {
      markAllLocally();
    }

    setIsMarkingAll(false);
  }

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
            disabled={unreadCount === 0 || isMarkingAll}
            onClick={() => void handleMarkAll()}
            type="button"
          >
            {isMarkingAll ? 'Marking...' : 'Mark all as read'}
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
                onClick={() => void handleOpen(item)}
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
