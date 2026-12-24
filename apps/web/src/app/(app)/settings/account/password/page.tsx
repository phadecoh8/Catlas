import Link from 'next/link';
import {
  redirect,
} from 'next/navigation';
import {
  ArrowLeft,
} from 'lucide-react';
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
          <Link aria-label="Back to account" href="/settings/account">
            <ArrowLeft aria-hidden="true" />
          </Link>
          <h1>Change password</h1>
        </div>
        <p>Sign in to change your password.</p>
      </main>
    );
  }

  return (
    <main className="app-screen information-screen account-screen">
      <div className="detail-page-title">
        <Link aria-label="Back to account" href="/settings/account">
          <ArrowLeft aria-hidden="true" />
        </Link>
        <h1>Change password</h1>
      </div>
      <ChangePasswordForm variant="account" />
    </main>
  );
}
