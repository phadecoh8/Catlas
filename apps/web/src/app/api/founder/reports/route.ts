import {
  apiError,
} from '@/lib/api/errors';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  mapReport,
  REPORT_SELECT,
  type ReportRow,
} from '@/lib/admin/reports';
import {
  requireFounderApi,
} from '@/lib/founder/route';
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

  const access = await requireFounderApi();

  if (!access.ok) {
    return access.response;
  }

  const params = new URLSearchParams({
    select: REPORT_SELECT,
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
