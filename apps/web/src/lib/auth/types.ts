const DASHBOARD_BY_ROLE: Record<string, string> = {
  founder: '/admin/founder',
  school: '/admin/school',
  dean: '/admin/dean',
  hod: '/admin/department',
  committee: '/admin/department',
  department_committee: '/admin/department',
  governor: '/admin/governor',
  class_governor: '/admin/governor',
  student: '/home',
};

export const DEPARTMENT_ROLES = [
  'hod',
  'committee',
] as const;

export const GOVERNOR_ROLES = [
  'class_governor',
] as const;

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  firstName: string;
  surname: string;
  phone: string;
  avatarUrl: string;
  school: string;
  schoolId: string | null;
  faculty: string;
  facultyId: string | null;
  department: string;
  departmentId: string | null;
  level: number | null;
  role: string;
  provider: 'supabase';
  mustChangePassword: boolean;
};

export type ActiveSession = {
  user: AuthUser;
  redirectTo: string;
};

export type AuthSession = ActiveSession | null;

export function normalizeRole(role: string): string {
  const value = role.trim()
    .toLowerCase();

  if (value === 'vc' || value === 'vice_chancellor') {
    return 'school';
  }

  if (value === 'governor') {
    return 'class_governor';
  }

  if (value === 'department_committee') {
    return 'committee';
  }

  return value;
}

export function getDashboardPath(role: string): string | null {
  return DASHBOARD_BY_ROLE[normalizeRole(role)] ?? null;
}

export function isAdminRole(role: string): boolean {
  const normalized = normalizeRole(role);

  return normalized !== 'student' && getDashboardPath(normalized) !== null;
}
