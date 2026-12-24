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
  type ReportRow,
} from '@/lib/admin/reports';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export async function GET() {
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
    return apiError(401, 'UNAUTHENTICATED', 'Sign in to view reports.');
  }

  if (session.user.mustChangePassword) {
    return apiError(
      403,
      'PASSWORD_CHANGE_REQUIRED',
      'Change your temporary password before viewing reports.',
    );
  }

  const scopeError = reportAuthError(session.user);

  if (scopeError) {
    return apiError(scopeError.status, scopeError.code, scopeError.message);
  }

  if (!session.user.schoolId) {
    return apiError(
      403,
      'FORBIDDEN_SCOPE',
      'Your account is missing a school scope.',
    );
  }

  const params = new URLSearchParams({
    select: REPORT_SELECT,
    school_id: `eq.${session.user.schoolId}`,
    order: 'created_at.desc,id.desc',
    limit: '100',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/reports?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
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
      'REPORTS_QUERY_FAILED',
      'We could not load reports. Please try again later.',
    );
  }

  const rows = (await response.json()) as ReportRow[];

  return Response.json(
    {
      reports: rows.map(mapReport),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
