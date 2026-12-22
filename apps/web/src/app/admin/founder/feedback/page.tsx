import {
  FounderFeedbackPage,
} from '@/components/admin/founder-pages';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FounderFeedbackRoute() {
  const {
    previewMode,
  } = await requireAdminPage(['founder']);

  return <FounderFeedbackPage previewMode={previewMode} />;
}
