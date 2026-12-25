import {
  StudentDirectory,
} from '@/components/admin/student-directory';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FacultyStudentsPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['faculty']);

  return (
    <StudentDirectory
      previewMode={previewMode}
      role="faculty"
      scopeDescription={
        previewMode
          ? 'Preview: all students in the faculty.'
          : `Students in ${session?.user.faculty || 'your faculty'}.`
      }
      subtitle="Students in your faculty, across every department."
      title="Students"
    />
  );
}
