import {
  z,
} from 'zod';
import type {
  SupabaseConfig,
} from '@/lib/supabase/config';
import type {
  AuthUser,
} from '@/lib/auth/types';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  weeklyScheduleSchema,
  type WeeklyScheduleEntry,
} from '@/lib/weekly-schedule';

export type StudentAnnouncement = {
  id: string;
  title: string;
  body: string;
  bannerUrl: string | null;
  endsOn: string;
  author: string;
  createdAt: string;
};

export type StudentEventLocationType = 'none' | 'campus' | 'outside';

export type StudentEvent = {
  id: string;
  title: string;
  description: string;
  venue: string;
  bannerUrl: string | null;
  locationType: StudentEventLocationType;
  campusLocationName: string;
  outsideLocation: string;
  author: string;
  startsAt: string;
  endsAt: string | null;
};

export function eventLocationLabel(
  event: Pick<
    StudentEvent,
    'locationType' | 'campusLocationName' | 'outsideLocation'
  >,
): string {
  if (event.locationType === 'campus' && event.campusLocationName) {
    return `On campus · ${event.campusLocationName}`;
  }

  if (event.locationType === 'outside' && event.outsideLocation) {
    return `Outside campus · ${event.outsideLocation}`;
  }

  return '';
}

export type StudentClassUpdate = {
  id: string;
  courseCode: string;
  courseTitle: string;
  venue: string;
  locationId: string | null;
  startsAt: string;
  endsAt: string | null;
  status: 'scheduled' | 'cancelled' | 'moved';
  previousStartsAt: string | null;
  previousEndsAt: string | null;
  previousVenue: string | null;
  notes: string;
};

export type StudentAssignment = {
  id: string;
  courseCode: string;
  title: string;
  deadlineAt: string;
  submissionMode: 'online' | 'in_school';
  submissionLocationId: string | null;
  submissionDetails: string;
  notes: string;
};

export type StudentContentResult<T> =
  | {
    ok: true;
    items: T[];
  }
  | {
    ok: false;
    error: 'missing_scope' | 'unavailable' | 'query_failed';
  };

type AnnouncementRow = {
  id: string;
  scope: string;
  title: string;
  body: string;
  banner_url: string | null;
  ends_on: string | null;
  author_role: string;
  faculty_id: string | null;
  department_id: string | null;
  created_at: string;
};

type EventRow = {
  id: string;
  scope: string;
  title: string;
  description: string | null;
  venue: string | null;
  banner_url: string | null;
  banner_public_id: string | null;
  location_type: string | null;
  campus_location_id: string | null;
  campus_location_name: string | null;
  outside_location: string | null;
  author_role: string;
  starts_at: string;
  ends_at: string | null;
  faculty_id: string | null;
  department_id: string | null;
};

type ClassUpdateRow = {
  id: string;
  course_code: string;
  course_title: string;
  venue: string;
  location_id: string | null;
  starts_at: string;
  ends_at: string | null;
  status: string;
  previous_starts_at: string | null;
  previous_ends_at: string | null;
  previous_venue: string | null;
  notes: string | null;
};

type AssignmentRow = {
  id: string;
  course_code: string;
  title: string;
  deadline_at: string;
  submission_mode: string | null;
  submission_location_id: string | null;
  submission_details: string | null;
  notes: string | null;
};

export function authorLabel(role: string): string {
  if (role === 'school') {
    return 'School administration';
  }

  if (role === 'faculty') {
    return 'Faculty administration';
  }

  if (role === 'hod') {
    return 'Head of Department';
  }

  return 'School administration';
}

export function matchesAudience(
  row: {
    scope: string;
    faculty_id: string | null;
    department_id: string | null;
  },
  user: AuthUser,
): boolean {
  if (row.scope === 'school') {
    return true;
  }

  if (row.scope === 'faculty') {
    return Boolean(user.facultyId && row.faculty_id === user.facultyId);
  }

  if (row.scope === 'department') {
    return Boolean(
      user.departmentId && row.department_id === user.departmentId,
    );
  }

  return false;
}

export function audienceFilter(user: AuthUser): string {
  const clauses = [
    'scope.eq.school',
  ];

  if (user.facultyId) {
    clauses.push(
      `and(scope.eq.faculty,faculty_id.eq.${user.facultyId})`,
    );
  }

  if (user.departmentId) {
    clauses.push(
      `and(scope.eq.department,department_id.eq.${user.departmentId})`,
    );
  }

  return `(${clauses.join(',')})`;
}

async function fetchRows<T>(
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

function lagosDateString(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function setUpcomingFilter(
  params: URLSearchParams,
  startColumn: string,
  endColumn: string,
): void {
  const now = new Date().toISOString();

  params.set(
    'and',
    `(or(${endColumn}.gte.${now},and(${endColumn}.is.null,` +
    `${startColumn}.gte.${now})))`,
  );
}

export async function loadStudentAnnouncements(
  config: SupabaseConfig,
  user: AuthUser,
): Promise<StudentContentResult<StudentAnnouncement>> {
  if (!user.schoolId) {
    return {
      ok: false,
      error: 'missing_scope',
    };
  }

  const params = new URLSearchParams({
    select:
      'id,scope,title,body,banner_url,ends_on,author_role,faculty_id,' +
      'department_id,created_at',
    school_id: `eq.${user.schoolId}`,
    or: audienceFilter(user),
    order: 'created_at.desc,id.desc',
    limit: '100',
  });
  params.set(
    'and',
    `(or(ends_on.is.null,ends_on.gte.${lagosDateString()}))`,
  );
  const result = await fetchRows<AnnouncementRow>(
    config,
    'announcements',
    params,
  );

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    items: result.rows
      .filter((row) => {
        return matchesAudience(row, user);
      })
      .map((row) => {
        return {
          id: row.id,
          title: row.title,
          body: row.body,
          bannerUrl: row.banner_url ?? null,
          endsOn: row.ends_on ?? '',
          author: authorLabel(row.author_role),
          createdAt: row.created_at,
        };
      }),
  };
}

export async function loadStudentEvents(
  config: SupabaseConfig,
  user: AuthUser,
  upcomingOnly = false,
): Promise<StudentContentResult<StudentEvent>> {
  if (!user.schoolId) {
    return {
      ok: false,
      error: 'missing_scope',
    };
  }

  const params = new URLSearchParams({
    select:
      'id,scope,title,description,venue,banner_url,location_type,' +
      'campus_location_id,campus_location_name,outside_location,' +
      'author_role,starts_at,ends_at,faculty_id,department_id',
    school_id: `eq.${user.schoolId}`,
    or: audienceFilter(user),
    order: 'starts_at.asc,id.asc',
    limit: '100',
  });

  if (upcomingOnly) {
    setUpcomingFilter(params, 'starts_at', 'ends_at');
  }

  const result = await fetchRows<EventRow>(config, 'events', params);

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    items: result.rows
      .filter((row) => {
        return matchesAudience(row, user);
      })
      .map((row) => {
        const locationType = row.location_type === 'campus'
          || row.location_type === 'outside'
          ? row.location_type
          : 'none';

        return {
          id: row.id,
          title: row.title,
          description: row.description?.trim() ?? '',
          venue: row.venue?.trim() ?? '',
          bannerUrl: row.banner_url ?? null,
          locationType,
          campusLocationName: row.campus_location_name?.trim() ?? '',
          outsideLocation: row.outside_location?.trim() ?? '',
          author: authorLabel(row.author_role),
          startsAt: row.starts_at,
          endsAt: row.ends_at,
        };
      }),
  };
}

export function hasClassScope(user: AuthUser): boolean {
  return Boolean(user.schoolId && user.departmentId && user.level);
}

function mapClassUpdate(row: ClassUpdateRow): StudentClassUpdate {
  return {
    id: row.id,
    courseCode: row.course_code,
    courseTitle: row.course_title,
    venue: row.venue,
    locationId: row.location_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status === 'cancelled' || row.status === 'moved'
      ? row.status
      : 'scheduled',
    previousStartsAt: row.previous_starts_at,
    previousEndsAt: row.previous_ends_at,
    previousVenue: row.previous_venue,
    notes: row.notes?.trim() ?? '',
  };
}

export async function loadStudentClassUpdates(
  config: SupabaseConfig,
  user: AuthUser,
): Promise<StudentContentResult<StudentClassUpdate>> {
  if (!hasClassScope(user) || !user.schoolId || !user.departmentId) {
    return {
      ok: false,
      error: 'missing_scope',
    };
  }

  const params = new URLSearchParams({
    select:
      'id,course_code,course_title,venue,location_id,starts_at,ends_at,' +
      'status,previous_starts_at,previous_ends_at,previous_venue,notes',
    school_id: `eq.${user.schoolId}`,
    department_id: `eq.${user.departmentId}`,
    level: `eq.${user.level}`,
    order: 'starts_at.asc,id.asc',
    limit: '100',
  });
  setUpcomingFilter(params, 'starts_at', 'ends_at');
  const result = await fetchRows<ClassUpdateRow>(
    config,
    'class_updates',
    params,
  );

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    items: result.rows.map(mapClassUpdate),
  };
}

export async function loadStudentWeeklySchedule(
  config: SupabaseConfig,
  user: AuthUser,
): Promise<StudentContentResult<WeeklyScheduleEntry>> {
  if (!hasClassScope(user) || !user.schoolId || !user.departmentId) {
    return {
      ok: false,
      error: 'missing_scope',
    };
  }

  const params = new URLSearchParams({
    select: 'schedule',
    school_id: `eq.${user.schoolId}`,
    department_id: `eq.${user.departmentId}`,
    level: `eq.${user.level}`,
    limit: '1',
  });
  const result = await fetchRows<{
    schedule: unknown;
  }>(
    config,
    'weekly_class_schedules',
    params,
  );

  if (!result.ok) {
    return result;
  }

  const rows = result.rows[0]?.schedule ?? [];
  const parsed = weeklyScheduleSchema.safeParse(rows);

  if (!parsed.success) {
    return {
      ok: false,
      error: 'query_failed',
    };
  }

  return {
    ok: true,
    items: parsed.data.sort((first, second) => {
      return first.dayOfWeek - second.dayOfWeek
        || first.startTime.localeCompare(second.startTime);
    }),
  };
}

export async function loadStudentClassUpdate(
  config: SupabaseConfig,
  user: AuthUser,
  classUpdateId: string,
): Promise<
  | {
    ok: true;
    item: StudentClassUpdate;
  }
  | {
    ok: false;
    error: 'missing_scope' | 'unavailable' | 'query_failed' | 'not_found';
  }
> {
  const parsedId = z.string()
    .uuid()
    .safeParse(classUpdateId);

  if (!parsedId.success) {
    return {
      ok: false,
      error: 'not_found',
    };
  }

  if (!hasClassScope(user) || !user.schoolId || !user.departmentId) {
    return {
      ok: false,
      error: 'missing_scope',
    };
  }

  const params = new URLSearchParams({
    select:
      'id,course_code,course_title,venue,location_id,starts_at,ends_at,' +
      'status,previous_starts_at,previous_ends_at,previous_venue,notes',
    id: `eq.${parsedId.data}`,
    school_id: `eq.${user.schoolId}`,
    department_id: `eq.${user.departmentId}`,
    level: `eq.${user.level}`,
    limit: '1',
  });
  setUpcomingFilter(params, 'starts_at', 'ends_at');
  const result = await fetchRows<ClassUpdateRow>(
    config,
    'class_updates',
    params,
  );

  if (!result.ok) {
    return result;
  }

  const row = result.rows[0];

  if (!row) {
    return {
      ok: false,
      error: 'not_found',
    };
  }

  return {
    ok: true,
    item: mapClassUpdate(row),
  };
}

export async function loadStudentAssignments(
  config: SupabaseConfig,
  user: AuthUser,
): Promise<StudentContentResult<StudentAssignment>> {
  if (!hasClassScope(user) || !user.schoolId || !user.departmentId) {
    return {
      ok: false,
      error: 'missing_scope',
    };
  }

  const params = new URLSearchParams({
    select:
      'id,course_code,title,deadline_at,submission_mode,' +
      'submission_location_id,submission_details,notes',
    school_id: `eq.${user.schoolId}`,
    department_id: `eq.${user.departmentId}`,
    level: `eq.${user.level}`,
    order: 'deadline_at.asc,id.asc',
    limit: '100',
  });
  const result = await fetchRows<AssignmentRow>(
    config,
    'assignments',
    params,
  );

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    items: result.rows.map((row) => {
      return {
        id: row.id,
        courseCode: row.course_code,
        title: row.title,
        deadlineAt: row.deadline_at,
        submissionMode: row.submission_mode === 'online'
          ? 'online'
          : 'in_school',
        submissionLocationId: row.submission_location_id,
        submissionDetails: row.submission_details?.trim() ?? '',
        notes: row.notes?.trim() ?? '',
      };
    }),
  };
}
