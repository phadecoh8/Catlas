import {
  IndoorPlaceEditor,
} from '@/components/admin/indoor-place-editor';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolIndoorPlacesPage() {
  const {
    previewMode,
  } = await requireAdminPage(['school']);

  return <IndoorPlaceEditor previewMode={previewMode} />;
}
