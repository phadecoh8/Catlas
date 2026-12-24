import {
  SchoolReportsList,
} from '@/components/admin/report-list';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolReportsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['school']);

  return <SchoolReportsList previewMode={previewMode} />;
}
