import {
  apiError,
} from '@/lib/api/errors';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  buildTemplateCsv,
  isBulkImportKind,
} from '@/lib/admin/bulk-import';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{
    kind: string;
  }>;
};

export async function GET(
  _request: Request,
  context: RouteContext,
) {
  const access = await requireSchoolApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const {
    kind,
  } = await context.params;

  if (!isBulkImportKind(kind)) {
    return apiError(
      404,
      'IMPORT_KIND_NOT_FOUND',
      'Choose buildings, locations or indoor places.',
    );
  }

  return new Response(buildTemplateCsv(kind), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="catlas-${kind}-template.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
