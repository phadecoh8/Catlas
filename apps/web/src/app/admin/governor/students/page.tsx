import {
  StudentDirectory,
} from '@/components/admin/student-directory';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function ClassGovernorStudentsPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['class_governor']);

  return (
    <StudentDirectory
      previewMode={previewMode}
      role="governor"
      scopeDescription={
        previewMode
          ? 'Preview: students in the governor department and level.'
          : `${session?.user.department || 'Your department'}, ${session?.user.level || 'your'} level only.`
      }
      subtitle="Students in your department and level only."
      title="Students"
    />
  );
}
