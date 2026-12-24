import {
  FeedbackList,
} from '@/components/admin/feedback-list';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function DepartmentFeedbackPage() {
  const {
    previewMode,
  } = await requireAdminPage([
    'hod',
    'committee',
  ]);

  return (
    <FeedbackList
      previewMode={previewMode}
      role="department"
    />
  );
}
