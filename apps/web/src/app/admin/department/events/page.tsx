import {
  ContentManager,
} from '@/components/admin/content-manager';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function DepartmentEventsPage() {
  const {
    previewMode,
  } = await requireAdminPage([
    'hod',
    'committee',
  ]);

  return (
    <ContentManager
      kind="events"
      previewMode={previewMode}
      role="department"
    />
  );
}
