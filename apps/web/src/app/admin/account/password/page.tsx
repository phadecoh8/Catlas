import Link from 'next/link';
import {
  redirect,
} from 'next/navigation';
import {
  ChangePasswordForm,
} from '@/components/auth/change-password-form';
import {
  getSession,
} from '@/lib/auth/session';
import {
  isAdminRole,
} from '@/lib/auth/types';

export const dynamic = 'force-dynamic';

export default async function AdminAccountPasswordPage() {
  const session = await getSession();

  if (!session) {
    redirect('/meh/login');
  }

  if (!isAdminRole(session.user.role)) {
    redirect(session.redirectTo);
  }

  if (session.user.mustChangePassword) {
    redirect('/change-password');
  }

  return (
    <main className="admin-login-page">
      <section className="admin-login-card">
        <p className="admin-login-eyebrow">ACCOUNT SECURITY</p>
        <h1>Change password</h1>
        <p className="admin-login-description">
          Enter your current password and choose a new password that follows
          the 6 to 8 character rule, including an uppercase letter, a number,
          and one of # $ % & * !.
        </p>
        <div className="mt-6">
          <ChangePasswordForm
            email={session.user.email ?? ''}
            variant="account"
          />
        </div>
        <p className="auth-form-note">
          <Link href={session.redirectTo}>Back to dashboard</Link>
        </p>
      </section>
    </main>
  );
}
