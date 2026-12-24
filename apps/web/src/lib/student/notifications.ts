import {
  z,
} from 'zod';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import type {
  AuthUser,
} from '@/lib/auth/types';
import type {
  SupabaseConfig,
} from '@/lib/supabase/config';
import {
  audienceFilter,
  authorLabel,
  hasClassScope,
  matchesAudience,
} from '@/lib/student/content';

export type StudentNotificationKind =
  | 'announcement'
  | 'event'
  | 'class_update'
  | 'assignment'
  | 'reminder';

export type StudentNotification = {
  key: string;
  kind: StudentNotificationKind;
  title: string;
  description: string;
  timestamp: string;
  href: string;
  unread: boolean;
};

export type StudentNotificationsResult =
  | {
    ok: true;
    items: StudentNotification[];
    unreadCount: number;
  }
  | {
    ok: false;
    error: 'missing_scope' | 'unavailable' | 'query_failed';
  };

export type MarkNotificationsReadInput = z.infer<
  typeof notificationReadSchema
>;

export type MarkNotificationsReadResult =
  | {
    ok: true;
    marked: number;
  }
  | {
    ok: false;
    error:
      | 'missing_scope'
      | 'unavailable'
      | 'query_failed'
      | 'invalid_input';
  };

export type ClearNotificationsResult =
  | {
    ok: true;
    cleared: number;
  }
  | {
    ok: false;
    error: 'missing_scope' | 'unavailable' | 'query_failed';
  };

const REMINDER_HORIZON_MS = 7 * 24 * 60 * 60 * 1000;
const CLASS_REMINDER_HORIZON_MS = 24 * 60 * 60 * 1000;
const EDIT_WINDOW_MS = 60 * 1000;

export const notificationReadSchema = z.object({
  key: z.string()
    .trim()
    .min(1)
    .max(300)
    .optional(),
  keys: z.array(
    z.string()
      .trim()
      .min(1)
      .max(300),
  )
    .max(100)
    .optional(),
  all: z.boolean()
    .optional(),
})
  .refine((value) => {
    return Boolean(
      value.all === true
      || value.key
      || (value.keys && value.keys.length > 0),
    );
  }, {
    message: 'Choose notifications to mark as read.',
  });

type AnnouncementNotificationRow = {
  id: string;
  scope: string;
  title: string;
  author_role: string;
  faculty_id: string | null;
  department_id: string | null;
  created_at: string;
  updated_at: string | null;
};

type EventNotificationRow = {
  id: string;
  scope: string;
  title: string;
  venue: string | null;
  location_type: string | null;
  campus_location_name: string | null;
  outside_location: string | null;
  author_role: string;
  faculty_id: string | null;
  department_id: string | null;
  starts_at: string;
  created_at: string;
  updated_at: string | null;
};

type ClassNotificationRow = {
  id: string;
  course_code: string;
  course_title: string;
  venue: string;
  starts_at: string;
  status: string;
  created_at: string;
  updated_at: string | null;
};

type AssignmentNotificationRow = {
  id: string;
  course_code: string;
  title: string;
  deadline_at: string;
  created_at: string;
  updated_at: string | null;
};

async function fetchTableRows<T>(
  config: SupabaseConfig,
  table: string,
  params: URLSearchParams,
): Promise<
  | {
    ok: true;
    rows: T[];
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  }
> {
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/${table}?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return {
      ok: false,
      error: 'unavailable',
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: 'query_failed',
    };
  }

  const rows = (await response.json()) as T[];

  return {
    ok: true,
    rows,
  };
}

async function loadNotificationKeys(
  config: SupabaseConfig,
  user: AuthUser,
  table: 'notification_reads' | 'notification_dismissals',
): Promise<Set<string>> {
  if (!user.schoolId) {
    return new Set();
  }

  const params = new URLSearchParams({
    select: 'notification_key',
    school_id: `eq.${user.schoolId}`,
    user_id: `eq.${user.id}`,
    limit: '1000',
  });
  const result = await fetchTableRows<{
    notification_key: string;
  }>(config, table, params);

  if (!result.ok) {
    return new Set();
  }

  return new Set(result.rows.map((row) => {
    return row.notification_key;
  }));
}

function editedAt(createdAt: string, updatedAt: string | null): string {
  return updatedAt || createdAt;
}

function wasEdited(createdAt: string, updatedAt: string | null): boolean {
  if (!updatedAt) {
    return false;
  }

  return Date.parse(updatedAt) - Date.parse(createdAt) > EDIT_WINDOW_MS;
}

function isUpcoming(
  timestamp: string,
  nowMs: number,
  horizonMs: number,
): boolean {
  const time = Date.parse(timestamp);

  return Number.isFinite(time)
    && time > nowMs
    && time <= nowMs + horizonMs;
}

type NotificationDraft = Omit<StudentNotification, 'unread'> & {
  sourceTime: string;
};

function sortNotifications(
  first: NotificationDraft,
  second: NotificationDraft,
): number {
  const firstSourceTime = Date.parse(first.sourceTime);
  const secondSourceTime = Date.parse(second.sourceTime);

  if (firstSourceTime !== secondSourceTime) {
    return secondSourceTime - firstSourceTime;
  }

  const firstTime = Date.parse(first.timestamp);
  const secondTime = Date.parse(second.timestamp);

  if (firstTime !== secondTime) {
    return secondTime - firstTime;
  }

  return first.key.localeCompare(second.key);
}

export async function loadStudentNotifications(
  config: SupabaseConfig,
  user: AuthUser,
  nowMs: number = Date.now(),
): Promise<StudentNotificationsResult> {
  if (!user.schoolId) {
    return {
      ok: false,
      error: 'missing_scope',
    };
  }

  const classScope = hasClassScope(user)
    && Boolean(user.schoolId)
    && Boolean(user.departmentId);

  const announcementParams = new URLSearchParams({
    select:
      'id,scope,title,author_role,faculty_id,department_id,' +
      'created_at,updated_at',
    school_id: `eq.${user.schoolId}`,
    or: audienceFilter(user),
    order: 'updated_at.desc,id.desc',
    limit: '50',
  });
  const eventParams = new URLSearchParams({
    select:
      'id,scope,title,venue,location_type,campus_location_name,' +
      'outside_location,author_role,faculty_id,department_id,' +
      'starts_at,created_at,updated_at',
    school_id: `eq.${user.schoolId}`,
    or: audienceFilter(user),
    order: 'updated_at.desc,id.desc',
    limit: '50',
  });
  const classParams = new URLSearchParams({
    select:
      'id,course_code,course_title,venue,starts_at,status,' +
      'created_at,updated_at',
    school_id: `eq.${user.schoolId}`,
    department_id: `eq.${user.departmentId ?? ''}`,
    level: `eq.${user.level ?? 0}`,
    order: 'updated_at.desc,id.desc',
    limit: '50',
  });
  const assignmentParams = new URLSearchParams({
    select:
      'id,course_code,title,deadline_at,created_at,updated_at',
    school_id: `eq.${user.schoolId}`,
    department_id: `eq.${user.departmentId ?? ''}`,
    level: `eq.${user.level ?? 0}`,
    order: 'updated_at.desc,id.desc',
    limit: '50',
  });

  const [
    announcements,
    events,
    classUpdates,
    assignments,
    readKeys,
    dismissedKeys,
  ] = await Promise.all([
    fetchTableRows<AnnouncementNotificationRow>(
      config,
      'announcements',
      announcementParams,
    ),
    fetchTableRows<EventNotificationRow>(
      config,
      'events',
      eventParams,
    ),
    classScope
      ? fetchTableRows<ClassNotificationRow>(
        config,
        'class_updates',
        classParams,
      )
      : Promise.resolve({
        ok: true as const,
        rows: [] as ClassNotificationRow[],
      }),
    classScope
      ? fetchTableRows<AssignmentNotificationRow>(
        config,
        'assignments',
        assignmentParams,
      )
      : Promise.resolve({
        ok: true as const,
        rows: [] as AssignmentNotificationRow[],
      }),
    loadNotificationKeys(config, user, 'notification_reads'),
    loadNotificationKeys(config, user, 'notification_dismissals'),
  ]);

  for (const result of [
    announcements,
    events,
    classUpdates,
    assignments,
  ]) {
    if (!result.ok) {
      return result;
    }
  }

  if (
    !announcements.ok
    || !events.ok
    || !classUpdates.ok
    || !assignments.ok
  ) {
    return {
      ok: false,
      error: 'query_failed',
    };
  }

  const drafts: NotificationDraft[] = [];

  for (const row of announcements.rows) {
    if (!matchesAudience(row, user)) {
      continue;
    }

    const time = editedAt(row.created_at, row.updated_at);

    drafts.push({
      key: `announcement:${row.id}:${time}`,
      kind: 'announcement',
      title: wasEdited(row.created_at, row.updated_at)
        ? 'Announcement updated'
        : 'New announcement',
      description: `${row.title} · ${authorLabel(row.author_role)}`,
      timestamp: time,
      sourceTime: time,
      href: '/announcements',
    });
  }

  for (const row of events.rows) {
    if (!matchesAudience(row, user)) {
      continue;
    }

    const time = editedAt(row.created_at, row.updated_at);
    const campusName = row.location_type === 'campus'
      ? row.campus_location_name?.trim() ?? ''
      : '';
    const outsidePlace = row.location_type === 'outside'
      ? row.outside_location?.trim() ?? ''
      : '';
    const venue = row.venue?.trim() ?? '';
    const place = [
      campusName || outsidePlace,
      venue,
    ]
      .filter(Boolean)
      .join(' · ');

    drafts.push({
      key: `event:${row.id}:${time}`,
      kind: 'event',
      title: wasEdited(row.created_at, row.updated_at)
        ? 'Event updated'
        : 'New event',
      description: place ? `${row.title} · ${place}` : row.title,
      timestamp: time,
      sourceTime: time,
      href: '/events',
    });

    if (isUpcoming(row.starts_at, nowMs, REMINDER_HORIZON_MS)) {
      drafts.push({
        key: `reminder:event:${row.id}:${row.starts_at}`,
        kind: 'reminder',
        title: 'Upcoming event',
        description: place ? `${row.title} · ${place}` : row.title,
        timestamp: row.starts_at,
        sourceTime: time,
        href: '/events',
      });
    }
  }

  for (const row of classUpdates.rows) {
    const time = editedAt(row.created_at, row.updated_at);

    drafts.push({
      key: `class_update:${row.id}:${time}`,
      kind: 'class_update',
      title: row.status === 'cancelled'
        ? 'Class cancelled'
        : row.status === 'moved'
          ? 'Class moved'
          : 'New class update',
      description:
        `${row.course_code} · ${row.course_title} · ${row.venue}`,
      timestamp: time,
      sourceTime: time,
      href: `/classroom/${row.id}`,
    });

    if (
      row.status !== 'cancelled'
      && isUpcoming(row.starts_at, nowMs, CLASS_REMINDER_HORIZON_MS)
    ) {
      drafts.push({
        key: `reminder:class:${row.id}:${row.starts_at}`,
        kind: 'reminder',
        title: `${row.course_code} starts soon`,
        description: `${row.course_title} · ${row.venue}`,
        timestamp: row.starts_at,
        sourceTime: time,
        href: `/classroom/${row.id}`,
      });
    }
  }

  for (const row of assignments.rows) {
    const time = editedAt(row.created_at, row.updated_at);

    drafts.push({
      key: `assignment:${row.id}:${time}`,
      kind: 'assignment',
      title: wasEdited(row.created_at, row.updated_at)
        ? 'Assignment updated'
        : 'New assignment',
      description: `${row.course_code} · ${row.title}`,
      timestamp: time,
      sourceTime: time,
      href: '/assignments',
    });

    if (isUpcoming(row.deadline_at, nowMs, REMINDER_HORIZON_MS)) {
      drafts.push({
        key: `reminder:assignment:${row.id}:${row.deadline_at}`,
        kind: 'reminder',
        title: 'Assignment due soon',
        description: `${row.course_code} · ${row.title}`,
        timestamp: row.deadline_at,
        sourceTime: time,
        href: '/assignments',
      });
    }
  }

  const seenKeys = new Set<string>();
  const sortedDrafts = drafts
    .filter((item) => {
      if (dismissedKeys.has(item.key) || seenKeys.has(item.key)) {
        return false;
      }

      seenKeys.add(item.key);

      return true;
    })
    .sort(sortNotifications)
    .slice(0, 60);
  const items: StudentNotification[] = sortedDrafts.map((item) => {
    return {
      key: item.key,
      kind: item.kind,
      title: item.title,
      description: item.description,
      timestamp: item.timestamp,
      href: item.href,
      unread: !readKeys.has(item.key),
    };
  });
  const unreadCount = items.filter((item) => {
    return item.unread;
  }).length;

  return {
    ok: true,
    items,
    unreadCount,
  };
}

export async function loadStudentUnreadNotificationCount(
  config: SupabaseConfig,
  user: AuthUser,
): Promise<number> {
  const result = await loadStudentNotifications(config, user);

  if (!result.ok) {
    return 0;
  }

  return result.unreadCount;
}

export async function markStudentNotificationsRead(
  config: SupabaseConfig,
  user: AuthUser,
  input: MarkNotificationsReadInput,
): Promise<MarkNotificationsReadResult> {
  if (!user.schoolId) {
    return {
      ok: false,
      error: 'missing_scope',
    };
  }

  let keys: string[];

  if (input.all === true) {
    const feed = await loadStudentNotifications(config, user);

    if (!feed.ok) {
      return feed;
    }

    keys = feed.items.map((item) => {
      return item.key;
    });
  } else {
    keys = [
      ...(input.key ? [
        input.key,
      ] : []),
      ...(input.keys ?? []),
    ];
  }

  const uniqueKeys = Array.from(new Set(keys)).slice(0, 200);

  if (uniqueKeys.length === 0) {
    return {
      ok: true,
      marked: 0,
    };
  }

  const response = await fetch(
    `${config.url}/rest/v1/notification_reads` +
    '?on_conflict=user_id,notification_key',
    {
      method: 'POST',
      headers: adminRestHeaders(config, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify(uniqueKeys.map((key) => {
        return {
          school_id: user.schoolId,
          user_id: user.id,
          notification_key: key,
        };
      })),
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    },
  ).catch(() => {
    return null;
  });

  if (!response) {
    return {
      ok: false,
      error: 'unavailable',
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: 'query_failed',
    };
  }

  return {
    ok: true,
    marked: uniqueKeys.length,
  };
}

export async function clearStudentNotifications(
  config: SupabaseConfig,
  user: AuthUser,
): Promise<ClearNotificationsResult> {
  if (!user.schoolId) {
    return {
      ok: false,
      error: 'missing_scope',
    };
  }

  const feed = await loadStudentNotifications(config, user);

  if (!feed.ok) {
    return feed;
  }

  const keys = Array.from(new Set(feed.items.map((item) => {
    return item.key;
  }))).slice(0, 200);

  if (keys.length === 0) {
    return {
      ok: true,
      cleared: 0,
    };
  }

  const response = await fetch(
    `${config.url}/rest/v1/notification_dismissals` +
    '?on_conflict=user_id,notification_key',
    {
      method: 'POST',
      headers: adminRestHeaders(config, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify(keys.map((key) => {
        return {
          school_id: user.schoolId,
          user_id: user.id,
          notification_key: key,
        };
      })),
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    },
  ).catch(() => {
    return null;
  });

  if (!response) {
    return {
      ok: false,
      error: 'unavailable',
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: 'query_failed',
    };
  }

  return {
    ok: true,
    cleared: keys.length,
  };
}
