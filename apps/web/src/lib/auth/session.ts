import {
  getSupabaseConfig,
} from '@/lib/supabase/config';
import {
  createClient,
} from '@/lib/supabase/server';
import {
  mfaIsSatisfied,
} from './mfa';
import {
  readProfile,
} from './profile';
import {
  getDashboardPath, type AuthSession,
} from './types';

function isTrue(value: unknown): boolean {
  return value === true || value === 'true';
}

function displayName(name: string, email: string | undefined): string {
  return name || email?.split('@')[0] || 'There';
}

export async function getSession(): Promise<AuthSession> {
  if (!getSupabaseConfig()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data, error,
  } = await supabase.auth.getUser();

  if (error || !data.user) {
    return null;
  }

  const user = data.user;
  const profile = await readProfile(supabase, user.id);

  if (!profile) {
    return null;
  }

  const dashboardPath = getDashboardPath(profile.role);

  if (!dashboardPath) {
    return null;
  }

  const mfaVerified = await mfaIsSatisfied(supabase, profile.role);
  const metadata = user.user_metadata as Record<string, unknown>;
  const mustChangePassword = isTrue(metadata.must_change_password);
  const redirectTo = mustChangePassword
    ? '/change-password'
    : dashboardPath;

  return {
    user: {
      id: user.id,
      email: user.email ?? '',
      name: displayName(profile.name, user.email),
      firstName: profile.firstName,
      surname: profile.surname,
      school: profile.school,
      department: profile.department,
      role: profile.role,
      provider: 'supabase',
      mfaVerified,
      mustChangePassword,
    },
    redirectTo,
  };
}
