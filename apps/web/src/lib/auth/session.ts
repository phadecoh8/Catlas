import {
  cache,
} from 'react';
import {
  getSupabaseConfig,
} from '@/lib/supabase/config';
import {
  createClient,
} from '@/lib/supabase/server';
import {
  readProfile,
} from './profile';
import {
  getDashboardPath, type AuthSession,
} from './types';

function displayName(name: string, email: string | undefined): string {
  return name || email?.split('@')[0] || 'There';
}

export const getSession = cache(async (): Promise<AuthSession> => {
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

  let redirectTo = dashboardPath;

  if (profile.mustChangePassword) {
    redirectTo = '/change-password';
  } else if (
    profile.role === 'student'
    && profile.enrollmentStatus !== 'accepted'
  ) {
    redirectTo = '/enrollment-status';
  }

  return {
    user: {
      id: user.id,
      email: user.email ?? '',
      name: displayName(profile.name, user.email),
      firstName: profile.firstName,
      surname: profile.surname,
      phone: profile.phone,
      avatarUrl: profile.avatarUrl,
      school: profile.school,
      schoolId: profile.schoolId,
      faculty: profile.faculty,
      facultyId: profile.facultyId,
      department: profile.department,
      departmentId: profile.departmentId,
      level: profile.level,
      role: profile.role,
      provider: 'supabase',
      mustChangePassword: profile.mustChangePassword,
      enrollmentStatus: profile.enrollmentStatus,
    },
    redirectTo,
  };
});
