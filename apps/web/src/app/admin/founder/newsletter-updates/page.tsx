import {
  NewsletterComposer,
} from '@/components/admin/newsletter-composer';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FounderNewsletterUpdatesPage() {
  const {
    previewMode,
  } = await requireAdminPage(['founder']);

  return <NewsletterComposer previewMode={previewMode} />;
}
