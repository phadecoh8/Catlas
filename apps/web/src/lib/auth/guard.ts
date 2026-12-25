import {
  redirect,
} from 'next/navigation';
import {
  getSession,
} from './session';
import type {
  ActiveSession,
} from './types';

export type AdminPageAccess = {
  previewMode: boolean;
  session: ActiveSession | null;
};

export async function requireAdminPage(
  allowedRoles: readonly string[],
): Promise<AdminPageAccess> {
  const session = await getSession();

  if (!session) {
    if (process.env.NODE_ENV === 'development') {
      return {
        previewMode: true,
        session: null,
      };
    }

    redirect('/meh/login');
  }

  if (session.user.mustChangePassword) {
    redirect('/change-password');
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect(session.redirectTo);
  }

  return {
    previewMode: false,
    session,
  };
}

export async function requireSignedInPage(): Promise<ActiveSession> {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  if (session.user.mustChangePassword) {
    redirect('/change-password');
  }

  if (
    session.user.role === 'student'
    && session.user.enrollmentStatus !== 'accepted'
  ) {
    redirect('/enrollment-status');
  }

  return session;
}
