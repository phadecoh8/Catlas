import {
  StudentDirectory,
} from '@/components/admin/student-directory';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function DepartmentStudentsPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['hod', 'committee']);

  return (
    <StudentDirectory
      previewMode={previewMode}
      role="department"
      scopeDescription={
        previewMode
          ? 'Preview: students in the department by level.'
          : `Students in ${session?.user.department || 'your department'}, grouped by level.`
      }
      subtitle="Students in your department, one section per level."
      title="Students"
    />
  );
}
