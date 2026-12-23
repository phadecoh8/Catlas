import {
  apiError,
} from '@/lib/api/errors';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  loadBuildingNameMap,
  readBulkImportRequest,
  readImportRows,
  validateImportRows,
} from '@/lib/admin/bulk-import';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'IMPORTS_NOT_CONFIGURED',
      'Bulk uploads are not configured yet.',
    );
  }

  const access = await requireSchoolApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const input = await readBulkImportRequest(request);

  if (!input.ok) {
    return apiError(input.status, input.code, input.message);
  }

  const structure = readImportRows(input.kind, input.csv);

  if (!structure.ok) {
    return apiError(400, structure.code, structure.message);
  }

  const buildingResult = input.kind === 'buildings'
    ? {
      ok: true as const,
      buildings: new Map<string, string[]>(),
    }
    : await loadBuildingNameMap(config, access.schoolId);

  if (!buildingResult.ok) {
    if (buildingResult.error === 'unavailable') {
      return apiError(
        503,
        'IMPORTS_UNAVAILABLE',
        'Bulk uploads are unavailable right now. Try again shortly.',
      );
    }

    return apiError(
      502,
      'IMPORTS_QUERY_FAILED',
      'We could not check your school buildings. Please try again later.',
    );
  }

  const preview = validateImportRows(
    input.kind,
    structure.rows,
    buildingResult.buildings,
  );

  return Response.json(
    {
      kind: input.kind,
      ...preview,
      valid: !preview.hasErrors,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
