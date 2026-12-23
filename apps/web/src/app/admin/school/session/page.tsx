import {
  SessionDatesManager,
} from '@/components/admin/session-dates-form';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolSessionPage() {
  const {
    previewMode,
  } = await requireAdminPage(['school']);

  return <SessionDatesManager previewMode={previewMode} />;
}
