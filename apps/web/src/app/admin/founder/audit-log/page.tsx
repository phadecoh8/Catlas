import {
  getSession,
} from '@/lib/auth/session';
import {
  redirect,
} from 'next/navigation';
import AuditLogPage from '@/components/admin/audit-terminal';

export default async function FounderAuditLogRoute() {
  const session = await getSession();

  if (
    session?.user.role !== 'founder' ||
    session.user.provider !== 'supabase' ||
    session.user.mfaVerified !== true
  ) {
    redirect('/admin/login');
  }

  return <AuditLogPage />;
}
