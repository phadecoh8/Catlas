export type SupabaseConfig = {
  url: string;
  key: string;
};

function firstValue(...values: Array<string | undefined>): string | undefined {
  return values.find((value) => Boolean(value?.trim()))?.trim();
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = firstValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = firstValue(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  if (!url || !key) {
    return null;
  }

  return {
    url: url.replace(/\/$/, ''),
    key,
  };
}

export function getSupabaseAdminConfig(): SupabaseConfig | null {
  const url = firstValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = firstValue(
    process.env.SUPABASE_SECRET_KEY,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  );

  if (!url || !key) {
    return null;
  }

  return {
    url: url.replace(/\/$/, ''),
    key,
  };
}

export function requireSupabaseConfig(): SupabaseConfig {
  const config = getSupabaseConfig();

  if (!config) {
    throw new Error('Supabase browser config is missing.');
  }

  return config;
}
