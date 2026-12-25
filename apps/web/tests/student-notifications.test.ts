// @vitest-environment node
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';

const mocks = vi.hoisted(() => {
  return {
    getSession: vi.fn(),
  };
});

vi.mock('@/lib/auth/session', () => {
  return {
    getSession: mocks.getSession,
  };
});

import {
  GET as getNotifications,
} from '@/app/api/student/notifications/route';
import {
  POST as markNotificationsRead,
} from '@/app/api/student/notifications/read/route';
import {
  POST as clearNotifications,
} from '@/app/api/student/notifications/clear/route';
import {
  loadStudentNotifications,
} from '@/lib/student/notifications';

type FetchCall = [
  string,
  RequestInit | undefined,
];

const fetchMock = vi.fn();
const config = {
  url: 'https://catlas.supabase.co',
  key: 'sb_secret_test',
};
const schoolId = '11111111-1111-4111-8111-111111111111';
const facultyId = '22222222-2222-4222-8222-222222222222';
const departmentId = '44444444-4444-4444-8444-444444444444';
const otherDepartmentId = '55555555-5555-4555-8555-555555555555';
const studentId = '66666666-6666-4666-8666-666666666666';
const announcementKey =
  'announcement:a1:2026-12-24T07:00:00+01:00';
const assignmentReminderKey =
  'reminder:assignment:g1:2026-12-25T23:59:00+01:00';

const student = {
  id: studentId,
  email: 'student@example.com',
  name: 'Demo Student',
  firstName: 'Demo',
  surname: 'Student',
  phone: '',
  avatarUrl: '',
  school: 'Demo University',
  schoolId,
  faculty: 'Engineering',
  facultyId,
  department: 'Mechanical Engineering',
  departmentId,
  level: 300,
  role: 'student' as const,
  provider: 'supabase' as const,
  mustChangePassword: false,
  enrollmentStatus: 'accepted' as const,
};

function tableOf(input: string): string {
  const url = new URL(input);

  return url.pathname.replace('/rest/v1/', '');
}

function callUrl(index: number): URL {
  const call = fetchMock.mock.calls[index] as FetchCall;

  return new URL(call[0]);
}

function contentFixture() {
  return {
    announcements: [
      {
        id: 'a1',
        scope: 'school',
        title: 'School notice',
        author_role: 'school',
        faculty_id: null,
        department_id: null,
        created_at: '2026-12-24T07:00:00+01:00',
        updated_at: '2026-12-24T07:00:00+01:00',
      },
      {
        id: 'a2',
        scope: 'department',
        title: 'Other department',
        author_role: 'hod',
        faculty_id: facultyId,
        department_id: otherDepartmentId,
        created_at: '2026-12-24T06:30:00+01:00',
        updated_at: '2026-12-24T06:30:00+01:00',
      },
      {
        id: 'a3',
        scope: 'faculty',
        title: 'Edited faculty notice',
        author_role: 'faculty',
        faculty_id: facultyId,
        department_id: null,
        created_at: '2026-12-24T05:00:00+01:00',
        updated_at: '2026-12-24T06:00:00+01:00',
      },
    ],
    events: [
      {
        id: 'e1',
        scope: 'faculty',
        title: 'Career fair',
        venue: 'Room 2',
        location_type: 'campus',
        campus_location_name: 'Main Hall',
        outside_location: null,
        author_role: 'faculty',
        faculty_id: facultyId,
        department_id: null,
        starts_at: '2026-12-26T10:00:00+01:00',
        created_at: '2026-12-24T04:00:00+01:00',
        updated_at: '2026-12-24T04:00:00+01:00',
      },
      {
        id: 'e2',
        scope: 'school',
        title: 'Next month event',
        venue: null,
        location_type: 'outside',
        campus_location_name: null,
        outside_location: 'Town Hall',
        author_role: 'school',
        faculty_id: null,
        department_id: null,
        starts_at: '2027-01-05T10:00:00+01:00',
        created_at: '2026-12-24T03:00:00+01:00',
        updated_at: '2026-12-24T03:00:00+01:00',
      },
    ],
    class_updates: [
      {
        id: 'u1',
        course_code: 'ENG 301',
        course_title: 'Engineering Mathematics',
        venue: 'Hall A',
        starts_at: '2026-12-24T21:00:00+01:00',
        status: 'scheduled',
        created_at: '2026-12-24T02:00:00+01:00',
        updated_at: '2026-12-24T02:00:00+01:00',
      },
      {
        id: 'u2',
        course_code: 'ENG 302',
        course_title: 'Fluid Mechanics',
        venue: 'Hall B',
        starts_at: '2026-12-24T22:00:00+01:00',
        status: 'cancelled',
        created_at: '2026-12-24T01:30:00+01:00',
        updated_at: '2026-12-24T01:30:00+01:00',
      },
    ],
    assignments: [
      {
        id: 'g1',
        course_code: 'ENG 305',
        title: 'Lab report',
        deadline_at: '2026-12-25T23:59:00+01:00',
        created_at: '2026-12-24T00:30:00+01:00',
        updated_at: '2026-12-24T00:30:00+01:00',
      },
      {
        id: 'g2',
        course_code: 'ENG 306',
        title: 'Past assignment',
        deadline_at: '2026-12-20T23:59:00+01:00',
        created_at: '2026-12-24T00:00:00+01:00',
        updated_at: '2026-12-24T00:00:00+01:00',
      },
    ],
    notification_reads: [
      {
        notification_key: announcementKey,
      },
      {
        notification_key: assignmentReminderKey,
      },
    ],
  };
}

function mockContentTables(
  readsStatus = 200,
  dismissedKeys: string[] = [],
): void {
  const fixture = contentFixture();

  fetchMock.mockImplementation((input: string, init?: RequestInit) => {
    const table = tableOf(input);

    if (init?.method === 'POST') {
      return Promise.resolve(Response.json([
        {
          notification_key: 'saved',
        },
      ], {
        status: 201,
      }));
    }

    if (table === 'notification_reads') {
      if (readsStatus !== 200) {
        return Promise.resolve(new Response('error', {
          status: readsStatus,
        }));
      }

      return Promise.resolve(Response.json(fixture.notification_reads));
    }

    if (table === 'notification_dismissals') {
      return Promise.resolve(Response.json(dismissedKeys.map((key) => {
        return {
          notification_key: key,
        };
      })));
    }

    const rows = fixture[table as keyof typeof fixture] ?? [];

    return Promise.resolve(Response.json(rows));
  });
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue({
    user: student,
    redirectTo: '/home',
  });
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('student notifications', () => {
  it('derives scoped content, upcoming reminders and read state', async () => {
    mockContentTables();
    const nowMs = Date.parse('2026-12-24T09:00:00+01:00');
    const result = await loadStudentNotifications(config, student, nowMs);

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.items.map((item) => {
      return item.key;
    })).toEqual([
      announcementKey,
      'announcement:a3:2026-12-24T06:00:00+01:00',
      'reminder:event:e1:2026-12-26T10:00:00+01:00',
      'event:e1:2026-12-24T04:00:00+01:00',
      'event:e2:2026-12-24T03:00:00+01:00',
      'reminder:class:u1:2026-12-24T21:00:00+01:00',
      'class_update:u1:2026-12-24T02:00:00+01:00',
      'class_update:u2:2026-12-24T01:30:00+01:00',
      assignmentReminderKey,
      'assignment:g1:2026-12-24T00:30:00+01:00',
      'assignment:g2:2026-12-24T00:00:00+01:00',
    ]);
    expect(result.items[0].unread).toBe(false);
    expect(result.items[1]).toMatchObject({
      title: 'Announcement updated',
      description: 'Edited faculty notice · Faculty administration',
      unread: true,
    });
    expect(result.items[2]).toMatchObject({
      kind: 'reminder',
      title: 'Upcoming event',
      description: 'Career fair · Main Hall · Room 2',
      unread: true,
    });
    expect(result.items[4]).toMatchObject({
      kind: 'event',
      description: 'Next month event · Town Hall',
    });
    expect(result.items[5]).toMatchObject({
      kind: 'reminder',
      title: 'ENG 301 starts soon',
      unread: true,
    });
    expect(result.items[7]).toMatchObject({
      title: 'Class cancelled',
      href: '/classroom/u2',
    });
    expect(result.items[8].unread).toBe(false);
    expect(result.unreadCount).toBe(9);
    expect(callUrl(0).searchParams.get('school_id')).toBe(`eq.${schoolId}`);
    expect(callUrl(0).searchParams.get('or')).toContain('scope.eq.school');
    expect(callUrl(2).searchParams.get('department_id'))
      .toBe(`eq.${departmentId}`);
    expect(callUrl(2).searchParams.get('level')).toBe('eq.300');
    expect(callUrl(4).searchParams.get('user_id')).toBe(`eq.${studentId}`);
  });

  it('treats reads as unread when the read store is unavailable', async () => {
    mockContentTables(500);
    const nowMs = Date.parse('2026-12-24T09:00:00+01:00');
    const result = await loadStudentNotifications(config, student, nowMs);

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.items.length).toBe(11);
    expect(result.unreadCount).toBe(11);
  });

  it('returns the scoped notification feed from the API', async () => {
    mockContentTables();
    const response = await getNotifications();
    const body = (await response.json()) as {
      notifications: unknown[];
      unreadCount: number;
    };

    expect(response.status).toBe(200);
    expect(body.notifications.length).toBeGreaterThan(0);
    expect(typeof body.unreadCount).toBe('number');
  });

  it('marks one notification as read for the signed-in student', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([
      {
        notification_key: announcementKey,
      },
    ], {
      status: 201,
    }));
    const response = await markNotificationsRead(new Request(
      'https://mycatlas.vercel.app/api/student/notifications/read',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          key: announcementKey,
        }),
      },
    ));
    const body = (await response.json()) as {
      marked: number;
    };
    const [url, init] = fetchMock.mock.calls[0] as FetchCall;
    const saved = JSON.parse(String(init?.body)) as Array<{
      school_id: string;
      user_id: string;
      notification_key: string;
    }>;

    expect(response.status).toBe(200);
    expect(body).toEqual({
      marked: 1,
    });
    expect(url).toContain('/rest/v1/notification_reads');
    expect(url).toContain('on_conflict=user_id,notification_key');
    expect(init?.method).toBe('POST');
    expect(saved).toEqual([
      {
        school_id: schoolId,
        user_id: studentId,
        notification_key: announcementKey,
      },
    ]);
  });

  it('rejects an empty read request', async () => {
    const response = await markNotificationsRead(new Request(
      'https://mycatlas.vercel.app/api/student/notifications/read',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
        }),
      },
    ));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('hides dismissed notifications from the feed', async () => {
    mockContentTables(200, [
      announcementKey,
    ]);
    const nowMs = Date.parse('2026-12-24T09:00:00+01:00');
    const result = await loadStudentNotifications(config, student, nowMs);

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.items.length).toBe(10);
    expect(result.items.some((item) => {
      return item.key === announcementKey;
    })).toBe(false);
    expect(result.unreadCount).toBe(9);
  });

  it('clears the current notification feed for the signed-in student', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(
      Date.parse('2026-12-24T09:00:00+01:00'),
    );
    mockContentTables();
    const response = await clearNotifications();
    const body = (await response.json()) as {
      cleared: number;
    };
    const postCall = fetchMock.mock.calls.find((call) => {
      const init = (call as FetchCall)[1];

      return init?.method === 'POST';
    }) as FetchCall | undefined;
    const saved = JSON.parse(String(postCall?.[1]?.body)) as Array<{
      school_id: string;
      user_id: string;
      notification_key: string;
    }>;

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body).toEqual({
      cleared: 11,
    });
    expect(postCall?.[0]).toContain('/rest/v1/notification_dismissals');
    expect(postCall?.[0]).toContain('on_conflict=user_id,notification_key');
    expect(saved.length).toBe(11);
    expect(saved[0]).toEqual({
      school_id: schoolId,
      user_id: studentId,
      notification_key: announcementKey,
    });
  });
});
