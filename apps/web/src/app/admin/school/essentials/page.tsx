import {
  LocationEditor,
} from '@/components/admin/location-editor';
import {
  requireAdminPage,
} from '@/lib/auth/guard';
import {
  ESSENTIAL_CATEGORIES,
} from '@/lib/places/essentials';

export const dynamic = 'force-dynamic';

export default async function SchoolEssentialsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['school']);

  return (
    <LocationEditor
      categoryOptions={ESSENTIAL_CATEGORIES}
      previewMode={previewMode}
    />
  );
}
