import type {
  AnchorHTMLAttributes,
  ReactNode,
} from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  NotificationBell,
} from '@/components/layout/notification-bell';
import {
  NotificationList,
} from '@/components/notifications/notification-list';
import {
  StudentNotificationsProvider,
} from '@/components/notifications/notifications-provider';
import type {
  StudentNotification,
} from '@/lib/student/notifications';

vi.mock('next/link', () => {
  return {
    default: ({
      children,
      href,
      ...props
    }: {
      children: ReactNode;
      href: string;
    } & AnchorHTMLAttributes<HTMLAnchorElement>) => {
      return (
        <a href={href} {...props}>
          {children}
        </a>
      );
    },
  };
});

const fetchMock = vi.fn();
const notification: StudentNotification = {
  key: 'announcement:a1:2026-12-24T07:00:00+01:00',
  kind: 'announcement',
  title: 'New announcement',
  description: 'School notice · School',
  timestamp: '2026-12-24T07:00:00+01:00',
  href: '/announcements',
  unread: true,
};

function renderProvider() {
  return render(
    <StudentNotificationsProvider
      configured
      isStudent
    >
      <NotificationBell />
      <NotificationList />
    </StudentNotificationsProvider>,
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('student notifications provider', () => {
  it('loads the feed and clears the badge immediately when opened', async () => {
    fetchMock.mockImplementation((input: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return Promise.resolve(Response.json({
          marked: 1,
        }));
      }

      if (input === '/api/student/notifications') {
        return Promise.resolve(Response.json({
          notifications: [
            notification,
          ],
          unreadCount: 1,
        }));
      }

      return Promise.resolve(Response.json({
      }));
    });
    renderProvider();

    await waitFor(() => {
      expect(screen.getByRole('link', {
        name: 'Notifications, 1 unread',
      })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('link', {
      name: /New announcement/,
    }));

    expect(screen.getByRole('link', {
      name: 'Notifications',
    })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/student/notifications/read',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          key: notification.key,
        }),
      }),
    );
  });

  it('clears notifications and restores them if the request fails', async () => {
    let failClear = true;

    fetchMock.mockImplementation((input: string, init?: RequestInit) => {
      if (init?.method === 'POST' && input.endsWith('/clear')) {
        if (failClear) {
          return Promise.resolve(Response.json({
            error: {
              message: 'We could not clear notifications.',
            },
          }, {
            status: 502,
          }));
        }

        return Promise.resolve(Response.json({
          cleared: 1,
        }));
      }

      if (input === '/api/student/notifications') {
        return Promise.resolve(Response.json({
          notifications: [
            notification,
          ],
          unreadCount: 1,
        }));
      }

      return Promise.resolve(Response.json({
      }));
    });
    renderProvider();

    await waitFor(() => {
      expect(screen.getByRole('link', {
        name: /New announcement/,
      })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', {
      name: 'Clear notifications',
    }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'We could not clear notifications.',
      );
    });
    expect(screen.getByRole('link', {
      name: 'Notifications, 1 unread',
    })).toBeTruthy();

    failClear = false;
    fireEvent.click(screen.getByRole('button', {
      name: 'Clear notifications',
    }));

    await waitFor(() => {
      expect(screen.queryByRole('link', {
        name: /New announcement/,
      })).toBeNull();
    });
    expect(screen.getByRole('link', {
      name: 'Notifications',
    })).toBeTruthy();
    expect(screen.getByText(/No notifications yet/)).toBeTruthy();
  });
});
