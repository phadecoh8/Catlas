import {
  FounderSchoolsPage,
} from '@/components/admin/founder-pages';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FounderSchoolsRoute() {
  const {
    previewMode,
  } = await requireAdminPage(['founder']);

  return <FounderSchoolsPage previewMode={previewMode} />;
}
