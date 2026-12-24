import Link from 'next/link';
import {
  redirect,
} from 'next/navigation';
import {
  KeyRound,
} from 'lucide-react';
import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  DeleteAccountDialog,
} from '@/components/account/delete-account-dialog';
import {
  SignOutButton,
} from '@/components/auth/sign-out-button';
import {
  AccountForm,
} from '@/components/settings/account-form';
import {
  AvatarUpload,
} from '@/components/settings/avatar-upload';
import {
  getSession,
} from '@/lib/auth/session';

export default async function AccountPage() {
  const session = await getSession();

  if (!session) {
    if (process.env.NODE_ENV !== 'development') {
      redirect('/login');
    }

    return (
      <main className="app-screen information-screen account-screen">
        <div className="detail-page-title">
          <AppBackLink
            href="/settings"
            label="Back to settings"
          />
          <h1>Account</h1>
        </div>
        <p>Sign in to see your account details.</p>
      </main>
    );
  }

  const {
    user,
  } = session;
  const displayName = [user.firstName, user.surname]
    .filter(Boolean)
    .join(' ');

  return (
    <main className="app-screen information-screen account-screen">
      <div className="detail-page-title">
        <AppBackLink
          href="/settings"
          label="Back to settings"
        />
        <h1>Account</h1>
      </div>
      <AvatarUpload
        avatarUrl={user.avatarUrl}
        name={displayName}
      />
      <AccountForm
        department={user.department}
        firstName={user.firstName}
        school={user.school}
        surname={user.surname}
      />
      <Link
        className="outline-action account-password-link"
        href="/settings/account/password"
      >
        <KeyRound aria-hidden="true" />
        CHANGE PASSWORD
      </Link>
      <SignOutButton
        className="outline-action account-signout-button"
        label="SIGN OUT"
        showIcon
      />
      <DeleteAccountDialog />
    </main>
  );
}
