import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  mapReport,
  REPORT_SELECT,
  reportAuthError,
  reportStatusSchema,
  type ReportRow,
} from '@/lib/admin/reports';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const idSchema = z.string()
  .uuid();

export async function PATCH(
  request: Request,
  context: RouteContext,
) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'REPORTS_NOT_CONFIGURED',
      'Reports are not configured yet.',
    );
  }

  const session = await getSession();

  if (!session?.user.id || session.user.provider !== 'supabase') {
    return apiError(401, 'UNAUTHENTICATED', 'Sign in to update reports.');
  }

  if (session.user.mustChangePassword) {
    return apiError(
      403,
      'PASSWORD_CHANGE_REQUIRED',
      'Change your temporary password before updating reports.',
    );
  }

  const scopeError = reportAuthError(session.user);

  if (scopeError) {
    return apiError(scopeError.status, scopeError.code, scopeError.message);
  }

  const {
    id,
  } = await context.params;

  if (!idSchema.safeParse(id).success) {
    return apiError(404, 'REPORT_NOT_FOUND', 'Report not found.');
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(400, 'INVALID_INPUT', 'Choose a valid report status.');
  }

  const parsed = reportStatusSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(400, 'INVALID_INPUT', 'Choose a valid report status.');
  }

  const params = new URLSearchParams({
    select: REPORT_SELECT,
    id: `eq.${id}`,
    school_id: `eq.${session.user.schoolId ?? ''}`,
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/reports?${params.toString()}`,
      {
        method: 'PATCH',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify({
          status: parsed.data.status,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'REPORTS_UNAVAILABLE',
      'Reports are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'REPORT_UPDATE_FAILED',
      'We could not update the report. Please try again later.',
    );
  }

  const rows = (await response.json()) as ReportRow[];
  const row = rows[0];

  if (!row) {
    return apiError(404, 'REPORT_NOT_FOUND', 'Report not found.');
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: row.school_id,
    actorRole: session.user.role,
    actorId: session.user.id,
    action: 'report.updated',
    summary: `Updated report ${row.id} to ${parsed.data.status}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'report.updated',
      reportId: row.id,
    });
  }

  return Response.json(
    {
      report: mapReport(row),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
