import {
  redirect,
} from 'next/navigation';
import {
  ChangePasswordForm,
} from '@/components/auth/change-password-form';
import {
  getSession,
} from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function ChangePasswordPage() {
  const session = await getSession();

  if (!session) {
    if (process.env.NODE_ENV !== 'development') {
      redirect('/login');
    }

    return <ChangePasswordForm />;
  }

  if (!session.user.mustChangePassword) {
    redirect(session.redirectTo);
  }

  return <ChangePasswordForm />;
}
