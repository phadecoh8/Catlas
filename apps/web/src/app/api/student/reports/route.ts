import {
  apiError,
} from '@/lib/api/errors';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  cleanReportNote,
  mapReport,
  REPORT_SELECT,
  reportCreateSchema,
  type ReportRow,
} from '@/lib/admin/reports';
import {
  requireStudentApiAccess,
} from '@/lib/student/route';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

type PlaceRow = {
  id: string;
  name: string;
};

async function findReportPlace(
  config: {
    url: string;
    key: string;
  },
  locationId: string,
  schoolId: string,
): Promise<
  | {
    ok: true;
    place: PlaceRow | null;
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  }
> {
  for (const table of [
    'buildings',
    'locations',
  ]) {
    const params = new URLSearchParams({
      select: 'id,name',
      id: `eq.${locationId}`,
      school_id: `eq.${schoolId}`,
      limit: '1',
    });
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

    const rows = (await response.json()) as PlaceRow[];

    if (rows[0]) {
      return {
        ok: true,
        place: rows[0],
      };
    }
  }

  return {
    ok: true,
    place: null,
  };
}

export async function POST(request: Request) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'REPORTS_NOT_CONFIGURED',
      'Reports are not configured yet.',
    );
  }

  const access = await requireStudentApiAccess();

  if (!access.ok) {
    return access.response;
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Choose the problem type and try again.',
    );
  }

  const parsed = reportCreateSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Choose the problem type and try again.',
    );
  }

  const place = await findReportPlace(
    config,
    parsed.data.locationId,
    access.schoolId,
  );

  if (!place.ok) {
    if (place.error === 'unavailable') {
      return apiError(
        503,
        'REPORTS_UNAVAILABLE',
        'Reports are unavailable right now. Try again shortly.',
      );
    }

    return apiError(
      502,
      'REPORTS_QUERY_FAILED',
      'We could not check that place. Please try again later.',
    );
  }

  if (!place.place) {
    return apiError(
      400,
      'INVALID_LOCATION',
      'Choose a campus place in your school.',
    );
  }

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/reports?select=${REPORT_SELECT}`,
      {
        method: 'POST',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify({
          school_id: access.schoolId,
          location_id: place.place.id,
          location_name: place.place.name,
          reporter_id: access.userId,
          type: parsed.data.type,
          note: cleanReportNote(parsed.data.note),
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
      'REPORT_CREATE_FAILED',
      'We could not send your report. Please try again later.',
    );
  }

  const rows = (await response.json()) as ReportRow[];
  const row = rows[0];

  if (!row) {
    return apiError(
      502,
      'REPORT_CREATE_FAILED',
      'We could not send your report. Please try again later.',
    );
  }

  return Response.json(
    {
      report: mapReport(row),
    },
    {
      status: 201,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
