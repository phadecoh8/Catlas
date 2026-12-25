import {
  EnrollmentReview,
} from '@/components/admin/enrollment-review';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolEnrollmentReviewPage() {
  const {
    previewMode,
  } = await requireAdminPage(['school']);

  return <EnrollmentReview previewMode={previewMode} />;
}
