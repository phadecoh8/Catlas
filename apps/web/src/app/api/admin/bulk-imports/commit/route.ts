import {
  apiError,
} from '@/lib/api/errors';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  buildImportRecords,
  loadBuildingNameMap,
  readBulkImportRequest,
  readImportRows,
  validateImportRows,
} from '@/lib/admin/bulk-import';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

function insertPath(kind: string): string {
  if (kind === 'indoor-places') {
    return 'indoor_places';
  }

  return kind;
}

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

  if (preview.hasErrors) {
    return Response.json(
      {
        error: {
          code: 'IMPORT_HAS_ERRORS',
          message: 'Fix every row error before importing this file.',
        },
        rows: preview.rows,
      },
      {
        status: 422,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  const records = buildImportRecords(
    input.kind,
    preview.rows,
    buildingResult.buildings,
    access.schoolId,
  );
  const table = insertPath(input.kind);
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/${table}`,
      {
        method: 'POST',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        }),
        body: JSON.stringify(records),
        cache: 'no-store',
        signal: AbortSignal.timeout(15_000),
      },
    );
  } catch {
    return apiError(
      503,
      'IMPORTS_UNAVAILABLE',
      'Bulk uploads are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'IMPORT_COMMIT_FAILED',
      'Nothing was imported because the save failed. Try again later.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: access.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'bulk_import.committed',
    summary: `Imported ${records.length} ${input.kind} rows`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'bulk_import.committed',
      kind: input.kind,
    });
  }

  return Response.json(
    {
      imported: records.length,
      kind: input.kind,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
