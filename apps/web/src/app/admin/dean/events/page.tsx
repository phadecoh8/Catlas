import {
  ContentManager,
} from '@/components/admin/content-manager';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function DeanEventsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['dean']);

  return (
    <ContentManager
      kind="events"
      previewMode={previewMode}
      role="dean"
    />
  );
}
