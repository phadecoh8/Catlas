import {
  StudentDirectory,
} from '@/components/admin/student-directory';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolStudentsPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['school']);

  return (
    <StudentDirectory
      previewMode={previewMode}
      role="school"
      scopeDescription={
        previewMode
          ? 'Preview: all students in the school.'
          : `All students in ${session?.user.school || 'your school'}.`
      }
      subtitle="Students in your school."
      title="Students"
    />
  );
}
