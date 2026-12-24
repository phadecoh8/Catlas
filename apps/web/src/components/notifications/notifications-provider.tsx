'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  StudentNotification,
} from '@/lib/student/notifications';

export type NotificationsStatus =
  | 'signed_out'
  | 'not_configured'
  | 'loading'
  | 'ready'
  | 'missing_scope'
  | 'unavailable'
  | 'query_failed';

type NotificationsContextValue = {
  items: StudentNotification[];
  unreadCount: number;
  status: NotificationsStatus;
  isClearing: boolean;
  isMarkingAll: boolean;
  errorMessage: string;
  markRead: (key: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  clearNotifications: () => Promise<void>;
  refresh: () => Promise<void>;
};

type LoadResponse = {
  notifications?: StudentNotification[];
  error?: {
    code?: string;
    message?: string;
  };
};

type PostResult = {
  ok: boolean;
  message?: string;
};

const NotificationsContext = createContext<
  NotificationsContextValue | undefined
>(undefined);

function statusForError(code?: string): NotificationsStatus {
  if (code === 'FORBIDDEN_SCOPE') {
    return 'missing_scope';
  }

  if (code === 'NOTIFICATIONS_NOT_CONFIGURED') {
    return 'not_configured';
  }

  if (code === 'NOTIFICATIONS_QUERY_FAILED') {
    return 'query_failed';
  }

  return 'unavailable';
}

async function postAction(
  url: string,
  body: Record<string, unknown> | undefined,
  fallbackMessage: string,
): Promise<PostResult> {
  const response = await fetch(url, {
    method: 'POST',
    headers: body
      ? {
        'Content-Type': 'application/json',
      }
      : undefined,
    body: body ? JSON.stringify(body) : undefined,
    keepalive: true,
  }).catch(() => {
    return null;
  });

  if (!response) {
    return {
      ok: false,
      message: 'We could not reach the server. Try again shortly.',
    };
  }

  const result = (await response.json()
    .catch(() => null)) as {
      error?: {
        message?: string;
      };
    } | null;

  if (!response.ok) {
    return {
      ok: false,
      message: result?.error?.message ?? fallbackMessage,
    };
  }

  return {
    ok: true,
  };
}

export function StudentNotificationsProvider({
  children,
  configured,
  isStudent,
}: {
  children: ReactNode;
  configured: boolean;
  isStudent: boolean;
}) {
  const [items, setItems] = useState<StudentNotification[]>([]);
  const [status, setStatus] = useState<NotificationsStatus>(() => {
    if (!isStudent) {
      return 'signed_out';
    }

    return configured ? 'loading' : 'not_configured';
  });
  const [isClearing, setIsClearing] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const refresh = useCallback(async () => {
    if (!isStudent || !configured) {
      return;
    }

    const response = await fetch('/api/student/notifications', {
      cache: 'no-store',
    }).catch(() => {
      return null;
    });

    if (!response) {
      setStatus('unavailable');
      return;
    }

    const result = (await response.json()
      .catch(() => null)) as LoadResponse | null;

    if (!response.ok) {
      setStatus(statusForError(result?.error?.code));
      return;
    }

    setItems(result?.notifications ?? []);
    setStatus('ready');
  }, [
    configured,
    isStudent,
  ]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const unreadCount = useMemo(() => {
    return items.filter((item) => {
      return item.unread;
    }).length;
  }, [items]);

  async function markRead(key: string) {
    const target = items.find((item) => {
      return item.key === key;
    });

    if (!target || !target.unread) {
      return;
    }

    setErrorMessage('');
    setItems((current) => {
      return current.map((item) => {
        if (item.key !== key) {
          return item;
        }

        return {
          ...item,
          unread: false,
        };
      });
    });

    const result = await postAction(
      '/api/student/notifications/read',
      {
        key,
      },
      'We could not mark that as read.',
    );

    if (!result.ok) {
      setErrorMessage(result.message ?? 'We could not mark that as read.');
      setItems((current) => {
        return current.map((item) => {
          if (item.key !== key) {
            return item;
          }

          return {
            ...item,
            unread: true,
          };
        });
      });
    }
  }

  async function markAllAsRead() {
    if (unreadCount === 0 || isMarkingAll) {
      return;
    }

    const previousItems = items;

    setIsMarkingAll(true);
    setErrorMessage('');
    setItems((current) => {
      return current.map((item) => {
        return {
          ...item,
          unread: false,
        };
      });
    });

    const result = await postAction(
      '/api/student/notifications/read',
      {
        all: true,
      },
      'We could not mark notifications as read.',
    );

    if (!result.ok) {
      setErrorMessage(
        result.message ?? 'We could not mark notifications as read.',
      );
      setItems(previousItems);
    }

    setIsMarkingAll(false);
  }

  async function clearNotifications() {
    if (items.length === 0 || isClearing) {
      return;
    }

    const previousItems = items;

    setIsClearing(true);
    setErrorMessage('');
    setItems([]);

    const result = await postAction(
      '/api/student/notifications/clear',
      undefined,
      'We could not clear notifications.',
    );

    if (!result.ok) {
      setErrorMessage(
        result.message ?? 'We could not clear notifications.',
      );
      setItems(previousItems);
    }

    setIsClearing(false);
  }

  const value = useMemo<NotificationsContextValue>(() => {
    return {
      items,
      unreadCount,
      status,
      isClearing,
      isMarkingAll,
      errorMessage,
      markRead,
      markAllAsRead,
      clearNotifications,
      refresh,
    };
  }, [
    errorMessage,
    isClearing,
    isMarkingAll,
    items,
    refresh,
    status,
    unreadCount,
  ]);

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useStudentNotifications(): NotificationsContextValue {
  const value = useContext(NotificationsContext);

  if (!value) {
    throw new Error(
      'useStudentNotifications must be used within StudentNotificationsProvider.',
    );
  }

  return value;
}
