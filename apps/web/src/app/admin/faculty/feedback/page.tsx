import {
  FeedbackList,
} from '@/components/admin/feedback-list';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FacultyFeedbackPage() {
  const {
    previewMode,
  } = await requireAdminPage(['faculty']);

  return (
    <FeedbackList
      previewMode={previewMode}
      role="faculty"
    />
  );
}
