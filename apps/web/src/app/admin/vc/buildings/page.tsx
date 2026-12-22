import {
  BuildingEditor,
} from '@/components/admin/building-editor';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function ViceChancellorBuildingsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['vc']);

  return <BuildingEditor previewMode={previewMode} />;
}
