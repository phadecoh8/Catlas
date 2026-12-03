const DASHBOARD_BY_ROLE: Record<string, string> = {
  founder: '/admin/founder',
  vc: '/admin/vc',
  dean: '/admin/dean',
  hod: '/admin/department',
  committee: '/admin/department',
  department_committee: '/admin/department',
  governor: '/admin/governor',
  class_governor: '/admin/governor',
  student: '/home',
};

export type EnrollmentStatus = 'pending' | 'accepted' | 'declined';

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  provider: 'supabase';
  mfaVerified: boolean;
  mustChangePassword: boolean;
  enrollmentStatus: EnrollmentStatus | null;
};

export type ActiveSession = {
  user: AuthUser;
  redirectTo: string;
};

export type AuthSession = ActiveSession | null;

export function getDashboardPath(role: string): string | null {
  return DASHBOARD_BY_ROLE[role.toLowerCase()] ?? null;
}
