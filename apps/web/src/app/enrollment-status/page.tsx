import {
  redirect,
} from 'next/navigation';
import {
  EnrollmentStatusActions,
} from '@/components/auth/enrollment-status-actions';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  getSession,
} from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function EnrollmentStatusPage() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  if (session.user.mustChangePassword) {
    redirect('/change-password');
  }

  if (session.user.role !== 'student') {
    redirect(session.redirectTo);
  }

  if (session.user.enrollmentStatus === 'accepted') {
    redirect(session.redirectTo);
  }

  const isDeclined = session.user.enrollmentStatus === 'declined';

  return (
    <main className="admin-login-page">
      <section className="admin-login-card">
        <CatlasLogo className="mx-auto h-14 w-14" />
        <p className="admin-login-eyebrow">ENROLLMENT</p>
        <h1>
          {isDeclined
            ? 'Enrollment not approved'
            : 'Enrollment under review'}
        </h1>
        <p className="admin-login-description">
          {isDeclined
            ? 'Your school has not approved this student account. Check your details with the school administration, then contact support if you think this is a mistake.'
            : 'Your account is waiting for your school to confirm your student record. If your school uploaded a matching student list, approval may be automatic. Check back shortly or refresh this page.'}
        </p>
        <div className="mt-6">
          <EnrollmentStatusActions />
        </div>
      </section>
    </main>
  );
}
