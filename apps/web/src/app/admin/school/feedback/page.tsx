import {
  FeedbackList,
} from '@/components/admin/feedback-list';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolFeedbackPage() {
  const {
    previewMode,
  } = await requireAdminPage(['school']);

  return (
    <FeedbackList
      previewMode={previewMode}
      role="school"
    />
  );
}
