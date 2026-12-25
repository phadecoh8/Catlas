import {
  redirect,
} from 'next/navigation';
import {
  AppShell,
} from '@/components/layout/app-shell';
import {
  StudentNotificationsProvider,
} from '@/components/notifications/notifications-provider';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSession();

  if (!session) {
    if (process.env.NODE_ENV !== 'development') {
      redirect('/login');
    }
  } else if (session.user.role !== 'student') {
    redirect(session.redirectTo);
  } else if (session.user.enrollmentStatus !== 'accepted') {
    redirect('/enrollment-status');
  }

  const isStudent = session?.user.role === 'student';
  const configured = Boolean(getSupabaseAdminConfig());

  return (
    <StudentNotificationsProvider
      configured={configured}
      isStudent={isStudent}
    >
      <AppShell>{children}</AppShell>
    </StudentNotificationsProvider>
  );
}
