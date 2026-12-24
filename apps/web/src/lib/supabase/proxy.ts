import {
  createServerClient,
} from '@supabase/ssr';
import {
  NextResponse, type NextRequest,
} from 'next/server';
import {
  getSupabaseConfig,
} from './config';

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });

  const config = getSupabaseConfig();

  if (!config) {
    return response;
  }

  const hasAuthCookie = request.cookies.getAll()
    .some((cookie) => {
      return cookie.name.startsWith('sb-')
        && cookie.name.includes('-auth-token');
    });

  if (!hasAuthCookie) {
    return response;
  }

  const supabase = createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({
          name, value,
        }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({
          request,
        });

        cookiesToSet.forEach(({
          name, options, value,
        }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  await supabase.auth.getUser();

  return response;
}
