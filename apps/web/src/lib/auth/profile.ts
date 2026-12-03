import type {
  SupabaseClient,
} from '@supabase/supabase-js';
import type {
  EnrollmentStatus,
} from './types';

type ProfileRow = {
  first_name: string | null;
  role: string | null;
  surname: string | null;
  enrollment_status: string | null;
};

export type AuthProfile = {
  name: string;
  role: string;
  enrollmentStatus: EnrollmentStatus | null;
};

function toEnrollmentStatus(
  value: string | null,
): EnrollmentStatus | null {
  if (
    value === 'pending'
    || value === 'accepted'
    || value === 'declined'
  ) {
    return value;
  }

  return null;
}

export async function readProfile(
  supabase: SupabaseClient,
  userId: string,
): Promise<AuthProfile | null> {
  const {
    data, error,
  } = await supabase
    .from('profiles')
    .select('role,surname,first_name,enrollment_status')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const row = data as ProfileRow;
  const role = row.role?.trim().toLowerCase();

  if (!role) {
    return null;
  }

  const name = [row.first_name, row.surname]
    .filter(Boolean)
    .join(' ')
    .trim();

  return {
    name,
    role,
    enrollmentStatus: toEnrollmentStatus(row.enrollment_status),
  };
}
