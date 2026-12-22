import Link from 'next/link';
import {
  redirect,
} from 'next/navigation';
import {
  ArrowLeft, Upload, UserRound,
} from 'lucide-react';
import {
  DeleteAccountDialog,
} from '@/components/account/delete-account-dialog';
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
          <Link aria-label="Back to settings" href="/settings">
            <ArrowLeft aria-hidden="true" />
          </Link>
          <h1>Account</h1>
        </div>
        <p>Sign in to see your account details.</p>
      </main>
    );
  }

  const {
    user,
  } = session;

  return (
    <main className="app-screen information-screen account-screen">
      <div className="detail-page-title">
        <Link aria-label="Back to settings" href="/settings">
          <ArrowLeft aria-hidden="true" />
        </Link>
        <h1>Account</h1>
      </div>
      <div className="account-avatar-wrap">
        <div className="account-avatar-large">
          <UserRound aria-hidden="true" />
        </div>
        <button
          aria-label="Change profile photo"
          className="account-avatar-upload"
          type="button"
        >
          <Upload aria-hidden="true" />
        </button>
      </div>
      <section className="account-fields">
        <div className="account-field">
          <h2>Surname</h2>
          <p>{user.surname}</p>
        </div>
        <div className="account-field">
          <h2>First name</h2>
          <p>{user.firstName}</p>
        </div>
        <div className="account-field">
          <h2>School</h2>
          <p>{user.school}</p>
        </div>
        <div className="account-field">
          <h2>Department</h2>
          <p>{user.department}</p>
        </div>
      </section>
      <DeleteAccountDialog />
    </main>
  );
}
