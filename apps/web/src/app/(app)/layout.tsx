import {
  redirect,
} from 'next/navigation';
import {
  AppShell,
} from '@/components/layout/app-shell';
import {
  getSession,
} from '@/lib/auth/session';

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
    redirect('/login');
  }

  return <AppShell>{children}</AppShell>;
}
