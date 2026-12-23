import {
  ClassManager,
} from '@/components/admin/class-assignment-manager';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function GovernorClassesPage() {
  const {
    previewMode,
  } = await requireAdminPage(['class_governor']);

  return <ClassManager previewMode={previewMode} />;
}
