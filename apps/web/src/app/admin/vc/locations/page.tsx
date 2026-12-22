import {
  LocationEditor,
} from '@/components/admin/location-editor';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function ViceChancellorLocationsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['vc']);

  return <LocationEditor previewMode={previewMode} />;
}
