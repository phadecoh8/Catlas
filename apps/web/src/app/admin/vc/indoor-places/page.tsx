import {
  IndoorPlaceEditor,
} from '@/components/admin/indoor-place-editor';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function ViceChancellorIndoorPlacesPage() {
  const {
    previewMode,
  } = await requireAdminPage(['vc']);

  return <IndoorPlaceEditor previewMode={previewMode} />;
}
