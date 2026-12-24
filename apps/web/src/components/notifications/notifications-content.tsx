'use client';

import {
  useEffect,
  useRef,
} from 'react';
import {
  NotificationList,
} from '@/components/notifications/notification-list';
import {
  useStudentNotifications,
} from '@/components/notifications/notifications-provider';
import {
  Skeleton,
} from '@/components/ui/skeleton';

function NotificationListSkeleton() {
  return (
    <div
      aria-label="Loading notifications"
      className="notification-list"
      role="status"
    >
      {[
        1,
        2,
        3,
        4,
      ].map((row) => {
        return (
          <div className="notification-row" key={row}>
            <Skeleton className="h-10 w-10" />
            <div className="grid gap-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function NotificationsContent() {
  const {
    status,
    refresh,
  } = useStudentNotifications();
  const didCheckOnMount = useRef(false);

  useEffect(() => {
    if (didCheckOnMount.current) {
      return;
    }

    didCheckOnMount.current = true;

    if (status === 'ready') {
      void refresh();
    }
  }, [
    refresh,
    status,
  ]);

  if (status === 'loading') {
    return <NotificationListSkeleton />;
  }

  if (status === 'signed_out') {
    return (
      <section className="location-state">
        <h2>Sign in to see notifications</h2>
        <p>
          Use a student account to see updates for your department and level.
        </p>
      </section>
    );
  }

  if (status === 'not_configured') {
    return (
      <section className="location-state">
        <h2>Notifications are unavailable</h2>
        <p>Your school has not connected the notification service yet.</p>
      </section>
    );
  }

  if (status === 'missing_scope') {
    return (
      <section className="location-state">
        <h2>Account scope is incomplete</h2>
        <p>Your account is missing school details.</p>
      </section>
    );
  }

  if (status !== 'ready') {
    return (
      <section className="location-state">
        <h2>Notifications are unavailable right now</h2>
        <p>Try again shortly.</p>
      </section>
    );
  }

  return <NotificationList />;
}
