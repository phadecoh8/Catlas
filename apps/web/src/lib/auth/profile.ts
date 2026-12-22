import type {
  SupabaseClient,
} from '@supabase/supabase-js';

type RelationRow = {
  name: string | null;
};

type ProfileRow = {
  first_name: string | null;
  role: string | null;
  surname: string | null;
  schools: RelationRow | RelationRow[] | null;
  departments: RelationRow | RelationRow[] | null;
};

export type AuthProfile = {
  name: string;
  firstName: string;
  surname: string;
  role: string;
  school: string;
  department: string;
};

function relationName(
  relation: RelationRow | RelationRow[] | null,
): string {
  const row = Array.isArray(relation) ? relation[0] : relation;

  return row?.name?.trim() ?? '';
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
      'role,surname,first_name,schools(name),departments(name)',
    )
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const row = data as unknown as ProfileRow;
  const role = row.role?.trim().toLowerCase();

  if (!role) {
    return null;
  }

  const firstName = row.first_name?.trim() ?? '';
  const surname = row.surname?.trim() ?? '';
  const name = [firstName, surname]
    .filter(Boolean)
    .join(' ')
    .trim();

  return {
    name,
    firstName,
    surname,
    role,
    school: relationName(row.schools),
    department: relationName(row.departments),
  };
}
