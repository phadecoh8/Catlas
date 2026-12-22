import AuditLogPage from '@/components/admin/audit-terminal';
import {
  FounderAuditLogPage,
} from '@/components/admin/founder-pages';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function FounderAuditLogRoute() {
  const {
    previewMode,
  } = await requireAdminPage(['founder']);

  if (previewMode) {
    return <FounderAuditLogPage previewMode />;
  }

  return <AuditLogPage />;
}
