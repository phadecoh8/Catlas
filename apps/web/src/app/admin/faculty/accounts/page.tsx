import {
  AccountCreateForm,
} from '@/components/admin/account-create-form';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FacultyAccountsPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['faculty']);

  return (
    <AccountCreateForm
      parentRole="faculty"
      previewMode={previewMode}
      scope={{
        schoolId: previewMode ? null : session?.user.schoolId,
        facultyId: previewMode ? null : session?.user.facultyId,
      }}
    />
  );
}
