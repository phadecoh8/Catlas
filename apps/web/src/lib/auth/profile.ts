import type {
  SupabaseClient,
} from '@supabase/supabase-js';
import {
  normalizeRole,
  type EnrollmentStatus,
} from './types';

type RelationRow = {
  name: string | null;
};

type ProfileRow = {
  first_name: string | null;
  surname: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: string | null;
  school_id: string | null;
  faculty_id: string | null;
  department_id: string | null;
  level: number | null;
  must_change_password: boolean | null;
  enrollment_status: string | null;
  schools: RelationRow | RelationRow[] | null;
  faculties: RelationRow | RelationRow[] | null;
  departments: RelationRow | RelationRow[] | null;
};

export type AuthProfile = {
  name: string;
  firstName: string;
  surname: string;
  phone: string;
  avatarUrl: string;
  role: string;
  school: string;
  schoolId: string | null;
  faculty: string;
  facultyId: string | null;
  department: string;
  departmentId: string | null;
  level: number | null;
  mustChangePassword: boolean;
  enrollmentStatus: EnrollmentStatus | null;
};

function relationName(
  relation: RelationRow | RelationRow[] | null,
): string {
  const row = Array.isArray(relation) ? relation[0] : relation;

  return row?.name?.trim() ?? '';
}

function cleanId(value: string | null): string | null {
  const trimmed = value?.trim();

  return trimmed ? trimmed : null;
}

function parseEnrollmentStatus(
  role: string,
  value: string | null,
): EnrollmentStatus | null {
  if (role !== 'student') {
    return null;
  }

  const status = value?.trim()
    .toLowerCase();

  if (status === 'accepted' || status === 'declined') {
    return status;
  }

  return 'pending';
}

export async function readProfile(
  supabase: SupabaseClient,
  userId: string,
): Promise<AuthProfile | null> {
  const {
    data, error,
  } = await supabase
    .from('profiles')
    .select(
      'role,surname,first_name,phone,avatar_url,level,' +
      'must_change_password,enrollment_status,school_id,faculty_id,' +
      'department_id,schools(name),faculties(name),departments(name)',
    )
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    console.error('Supabase profile query failed', {
      code: error?.code ?? (data ? 'unknown' : 'profile_not_found'),
      status: error?.status ?? null,
    });
    return null;
  }

  const row = data as unknown as ProfileRow;
  const role = row.role?.trim()
    ? normalizeRole(row.role)
    : '';

  if (!role) {
    return null;
  }

  const firstName = row.first_name?.trim() ?? '';
  const surname = row.surname?.trim() ?? '';
  const name = [
    firstName,
    surname,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  return {
    name,
    firstName,
    surname,
    phone: row.phone?.trim() ?? '',
    avatarUrl: row.avatar_url?.trim() ?? '',
    role,
    school: relationName(row.schools),
    schoolId: cleanId(row.school_id),
    faculty: relationName(row.faculties),
    facultyId: cleanId(row.faculty_id),
    department: relationName(row.departments),
    departmentId: cleanId(row.department_id),
    level: row.level ?? null,
    mustChangePassword: row.must_change_password === true,
    enrollmentStatus: parseEnrollmentStatus(
      role,
      row.enrollment_status,
    ),
  };
}
