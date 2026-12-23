import {
  BuildingEditor,
} from '@/components/admin/building-editor';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolBuildingsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['school']);

  return <BuildingEditor previewMode={previewMode} />;
}
