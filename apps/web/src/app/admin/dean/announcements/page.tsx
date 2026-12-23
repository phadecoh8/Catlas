import {
  ContentManager,
} from '@/components/admin/content-manager';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function DeanAnnouncementsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['dean']);

  return (
    <ContentManager
      kind="announcements"
      previewMode={previewMode}
      role="dean"
    />
  );
}
