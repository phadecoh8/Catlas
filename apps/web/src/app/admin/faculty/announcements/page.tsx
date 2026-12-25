import {
  ContentManager,
} from '@/components/admin/content-manager';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FacultyAnnouncementsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['faculty']);

  return (
    <ContentManager
      kind="announcements"
      previewMode={previewMode}
      role="faculty"
    />
  );
}
