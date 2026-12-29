import {
  apiError,
} from '@/lib/api/errors';
import {
  readSessionLock,
  sessionLockedResponse,
} from '@/lib/admin/content';
import {
  requireGovernorApi,
} from '@/lib/admin/content-route';
import {
  parseWeeklyScheduleCsv,
} from '@/lib/admin/weekly-schedule';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import {
  weeklyScheduleSchema,
} from '@/lib/weekly-schedule';

export const dynamic = 'force-dynamic';

const MAX_FILE_BYTES = 1024 * 1024;
const SCHEDULE_SELECT = 'schedule,updated_at';

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'SCHEDULE_NOT_CONFIGURED',
      'Weekly schedules are not configured yet.',
    );
  }

  const access = await requireGovernorApi();

  if (!access.ok) {
    return access.response;
  }

  const params = new URLSearchParams({
    select: SCHEDULE_SELECT,
    school_id: `eq.${access.scope.schoolId}`,
    department_id: `eq.${access.scope.departmentId}`,
    level: `eq.${access.scope.level}`,
    limit: '1',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/weekly_class_schedules?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'SCHEDULE_UNAVAILABLE',
      'Weekly schedules are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'SCHEDULE_QUERY_FAILED',
      'We could not load the weekly schedule. Please try again later.',
    );
  }

  const rows = (await response.json()) as Array<{
    schedule: unknown;
    updated_at: string;
  }>;
  const row = rows[0];
  const parsed = weeklyScheduleSchema.safeParse(row?.schedule ?? []);

  if (!parsed.success) {
    return apiError(
      502,
      'SCHEDULE_QUERY_FAILED',
      'The saved weekly schedule could not be read.',
    );
  }

  return Response.json(
    {
      entries: parsed.data,
      updatedAt: row?.updated_at ?? null,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}

export async function POST(request: Request) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'SCHEDULE_NOT_CONFIGURED',
      'Weekly schedules are not configured yet.',
    );
  }

  const access = await requireGovernorApi();

  if (!access.ok) {
    return access.response;
  }

  const contentType = request.headers.get('content-type') ?? '';
  let file: FormDataEntryValue | null;

  try {
    const formData = await request.formData();
    file = formData.get('file');
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Choose a CSV schedule file to upload.',
    );
  }

  if (!(file instanceof File)) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Choose a CSV schedule file to upload.',
    );
  }

  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    return apiError(
      400,
      'FILE_TOO_LARGE',
      'Choose a CSV file between 1 byte and 1 MB.',
    );
  }

  if (
    !contentType.includes('multipart/form-data')
    || !file.name.toLowerCase().endsWith('.csv')
  ) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Upload the weekly schedule as a CSV file.',
    );
  }

  const parsed = parseWeeklyScheduleCsv(await file.text());

  if (parsed.missingHeaders.length > 0) {
    return Response.json(
      {
        error: {
          code: 'MISSING_COLUMNS',
          message:
            `The CSV is missing required columns: ${
              parsed.missingHeaders.join(', ')
            }.`,
        },
        details: parsed.errors,
      },
      {
        status: 422,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  if (parsed.errors.length > 0 || parsed.entries.length === 0) {
    return Response.json(
      {
        error: {
          code: 'INVALID_ROWS',
          message: 'Fix the CSV row errors before uploading the schedule.',
        },
        details: parsed.errors.slice(0, 20),
      },
      {
        status: 422,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  const lock = await readSessionLock(config, access.scope.schoolId);

  if (!lock.ok) {
    return apiError(lock.status, lock.code, lock.message);
  }

  if (lock.locked) {
    return sessionLockedResponse();
  }

  const params = new URLSearchParams({
    on_conflict: 'school_id,department_id,level',
    select: SCHEDULE_SELECT,
  });
  const body = {
    school_id: access.scope.schoolId,
    faculty_id: access.scope.facultyId,
    department_id: access.scope.departmentId,
    level: access.scope.level,
    schedule: parsed.entries,
    uploaded_by: access.session.user.id,
  };
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/weekly_class_schedules?${params.toString()}`,
      {
        method: 'POST',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=representation',
        }),
        body: JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'SCHEDULE_UNAVAILABLE',
      'Weekly schedules are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'SCHEDULE_UPLOAD_FAILED',
      'We could not save the weekly schedule. Please try again later.',
    );
  }

  const rows = (await response.json()) as Array<{
    updated_at: string;
  }>;
  const row = rows[0];

  if (!row) {
    return apiError(
      502,
      'SCHEDULE_UPLOAD_FAILED',
      'We could not confirm the saved weekly schedule.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.scope.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'weekly_class_schedule.uploaded',
    summary: `Uploaded weekly class schedule with ${parsed.entries.length} classes`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'weekly_class_schedule.uploaded',
    });
  }

  return Response.json(
    {
      entries: parsed.entries,
      updatedAt: row.updated_at,
    },
    {
      status: 201,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
