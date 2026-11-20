import type {
  SupabaseClient,
} from '@supabase/supabase-js';

const MFA_ROLES = new Set([
  'founder',
  'vc',
  'dean',
  'hod',
  'department_committee',
  'committee',
]);

export function requiresMfa(role: string): boolean {
  return MFA_ROLES.has(role.toLowerCase());
}

export async function mfaIsSatisfied(
  supabase: SupabaseClient,
  role: string,
): Promise<boolean> {
  if (!requiresMfa(role)) {
    return true;
  }

  const {
    data, error,
  } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  if (error || !data) {
    return false;
  }

  return data.currentLevel === 'aal2';
}
