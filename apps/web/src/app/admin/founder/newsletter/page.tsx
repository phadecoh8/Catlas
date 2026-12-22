import {
  FounderNewsletterPage,
} from '@/components/admin/founder-pages';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FounderNewsletterRoute() {
  const {
    previewMode,
  } = await requireAdminPage(['founder']);

  return <FounderNewsletterPage previewMode={previewMode} />;
}
