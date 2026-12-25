import {
  AccountCreateForm,
} from '@/components/admin/account-create-form';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolAccountsPage() {
  const {
    previewMode, session,
  } = await requireAdminPage(['school']);

  return (
    <AccountCreateForm
      parentRole="school"
      previewMode={previewMode}
      scope={{
        schoolId: previewMode ? null : session?.user.schoolId,
      }}
    />
  );
}
