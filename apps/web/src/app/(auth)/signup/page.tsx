import {
  redirect,
} from 'next/navigation';
import {
  SignupForm,
} from '@/components/auth/signup-form';
import {
  getSession,
} from '@/lib/auth/session';

export default async function SignupPage() {
  const session = await getSession();

  if (session) {
    redirect(session.redirectTo);
  }

  return <SignupForm />;
}
