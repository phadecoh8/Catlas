import {
  AccountCreateForm,
} from '@/components/admin/account-create-form';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FounderAccountsPage() {
  const {
    previewMode,
  } = await requireAdminPage(['founder']);

  return (
    <AccountCreateForm
      parentRole="founder"
      previewMode={previewMode}
    />
  );
}
