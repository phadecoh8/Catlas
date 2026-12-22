import {
  FounderProblemsPage,
} from '@/components/admin/founder-pages';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FounderProblemsRoute() {
  const {
    previewMode,
  } = await requireAdminPage(['founder']);

  return <FounderProblemsPage previewMode={previewMode} />;
}
