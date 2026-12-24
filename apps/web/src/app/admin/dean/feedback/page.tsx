import {
  FeedbackList,
} from '@/components/admin/feedback-list';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function DeanFeedbackPage() {
  const {
    previewMode,
  } = await requireAdminPage(['dean']);

  return (
    <FeedbackList
      previewMode={previewMode}
      role="dean"
    />
  );
}
