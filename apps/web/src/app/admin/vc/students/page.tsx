import {
  StudentDirectory,
} from '@/components/admin/student-directory';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function ViceChancellorStudentsPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['vc']);

  return (
    <StudentDirectory
      previewMode={previewMode}
      role="vc"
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
