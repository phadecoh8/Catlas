import {
  createServerClient,
} from '@supabase/ssr';
import {
  cookies,
} from 'next/headers';
import {
  requireSupabaseConfig,
} from './config';

export async function createClient() {
  const cookieStore = await cookies();
  const {
    key, url,
  } = requireSupabaseConfig();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({
            name, options, value,
          }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // A Server Component cannot write cookies. The proxy refreshes them.
        }
      },
    },
  });
}
