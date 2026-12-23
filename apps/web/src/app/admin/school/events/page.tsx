import {
  ContentManager,
} from '@/components/admin/content-manager';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolEventsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['school']);

  return (
    <ContentManager
      kind="events"
      previewMode={previewMode}
      role="school"
    />
  );
}
