import {
  LocationEditor,
} from '@/components/admin/location-editor';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolLocationsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['school']);

  return <LocationEditor previewMode={previewMode} />;
}
