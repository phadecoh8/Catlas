import {
  FounderOverview,
} from '@/components/admin/founder-pages';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FounderPage() {
  const {
    previewMode,
  } = await requireAdminPage(['founder']);

  return <FounderOverview previewMode={previewMode} />;
}
