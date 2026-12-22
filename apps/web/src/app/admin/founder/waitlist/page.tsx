import {
  FounderDashboard,
} from '@/components/admin/founder-dashboard';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FounderWaitlistPage() {
  const {
    previewMode,
  } = await requireAdminPage(['founder']);

  return <FounderDashboard previewMode={previewMode} />;
}
