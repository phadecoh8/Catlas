import {
  AccountCreateForm,
} from '@/components/admin/account-create-form';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function DepartmentAccountsPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['hod']);

  return (
    <AccountCreateForm
      parentRole="hod"
      previewMode={previewMode}
      scope={{
        schoolId: previewMode ? null : session?.user.schoolId,
        facultyId: previewMode ? null : session?.user.facultyId,
        departmentId: previewMode ? null : session?.user.departmentId,
      }}
    />
  );
}
