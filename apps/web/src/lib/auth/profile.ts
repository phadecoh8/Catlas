import type {
  SupabaseClient,
} from '@supabase/supabase-js';

type ProfileRow = {
  first_name: string | null;
  role: string | null;
  surname: string | null;
};

export type AuthProfile = {
  name: string;
  role: string;
};

export async function readProfile(
  supabase: SupabaseClient,
  userId: string,
): Promise<AuthProfile | null> {
  const {
    data, error,
  } = await supabase
    .from('profiles')
    .select('role,surname,first_name')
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
  };
}
