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
      <main className="app-screen information-screen account-screen account-page">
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
    <main className="app-screen information-screen account-screen account-page">
      <div className="detail-page-title">
        <AppBackLink
          href="/settings"
          label="Back to settings"
        />
        <h1>Account</h1>
      </div>
      <p className="account-page-intro">
        Manage your profile details and account security.
      </p>

      <section className="account-identity-card">
        <AvatarUpload
          avatarUrl={user.avatarUrl}
          name={displayName}
        />
        <div className="account-identity-copy">
          <span>YOUR PROFILE</span>
          <h2>{displayName || 'Catlas student'}</h2>
          <p>{user.email}</p>
          <small>{user.school}</small>
        </div>
      </section>

      <section className="account-settings-card">
        <div className="account-section-heading">
          <div>
            <h2>Personal details</h2>
            <p>Update the name shown across your Catlas account.</p>
          </div>
        </div>
        <AccountForm
          department={user.department}
          firstName={user.firstName}
          school={user.school}
          surname={user.surname}
        />
      </section>

      <section className="account-security-card">
        <div className="account-security-icon">
          <KeyRound aria-hidden="true" />
        </div>
        <div className="account-security-copy">
          <h2>Password and security</h2>
          <p>
            Get a secure reset code and link by email to choose a new
            password.
          </p>
        </div>
        <Link
          className="outline-action account-password-link"
          href="/settings/account/password"
        >
          Change password
        </Link>
      </section>

      <section className="account-exit-card">
        <div className="account-section-heading">
          <div>
            <h2>Account actions</h2>
            <p>Sign out on this device or remove your Catlas account.</p>
          </div>
        </div>
        <SignOutButton
          className="outline-action account-signout-button"
          label="SIGN OUT"
          showIcon
        />
        <DeleteAccountDialog />
      </section>
    </main>
  );
}
