import {
  ContentManager,
} from '@/components/admin/content-manager';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function DepartmentAnnouncementsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['hod']);

  return (
    <ContentManager
      kind="announcements"
      previewMode={previewMode}
      role="department"
    />
  );
}
