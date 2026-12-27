import {
  redirect,
} from 'next/navigation';
import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  ChangePasswordForm,
} from '@/components/auth/change-password-form';
import {
  getSession,
} from '@/lib/auth/session';

export default async function AccountPasswordPage() {
  const session = await getSession();

  if (!session) {
    if (process.env.NODE_ENV !== 'development') {
      redirect('/login');
    }

    return (
      <main className="app-screen information-screen account-screen">
        <div className="detail-page-title">
          <AppBackLink
            href="/settings/account"
            label="Back to account"
          />
          <h1>Change password</h1>
        </div>
        <p>Sign in to change your password.</p>
      </main>
    );
  }

  return (
    <main className="app-screen information-screen account-screen">
      <div className="detail-page-title">
        <AppBackLink
          href="/settings/account"
          label="Back to account"
        />
        <h1>Change password</h1>
      </div>
      <ChangePasswordForm
        email={session.user.email ?? ''}
        variant="account"
      />
    </main>
  );
}
