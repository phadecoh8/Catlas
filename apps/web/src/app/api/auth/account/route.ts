import {
  z,
} from 'zod';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getSupabaseConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const deleteAccountSchema = z.object({
  confirmation: z.literal('delete account'),
  password: z.string()
    .min(1)
    .max(128),
});

function apiError(
  status: number,
  code: string,
  message: string,
) {
  return Response.json(
    {
      error: {
        code,
        message,
      },
    },
    {
      status,
    },
  );
}

function getSecretKey(): string | null {
  const key = process.env.SUPABASE_SECRET_KEY
    ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  return key?.trim() || null;
}

export async function DELETE(request: Request) {
  const config = getSupabaseConfig();
  const secretKey = getSecretKey();

  if (!config || !secretKey) {
    return apiError(
      503,
      'ACCOUNT_DELETE_NOT_CONFIGURED',
      'Account deletion is not configured yet.',
    );
  }

  const session = await getSession();

  if (!session?.user.id || !session.user.email) {
    return apiError(
      401,
      'UNAUTHENTICATED',
      'Sign in to delete your account.',
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Type delete account and enter your password.',
    );
  }

  const parsed = deleteAccountSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Type delete account and enter your password.',
    );
  }

  let passwordResponse: Response;

  try {
    passwordResponse = await fetch(
      `${config.url}/auth/v1/token?grant_type=password`,
      {
        method: 'POST',
        headers: {
          apikey: config.key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: session.user.email,
          password: parsed.data.password,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'ACCOUNT_DELETE_UNAVAILABLE',
      'Account deletion is unavailable right now. Try again shortly.',
    );
  }

  if (passwordResponse.status === 429) {
    return apiError(
      429,
      'RATE_LIMITED',
      'Too many attempts. Wait a little and try again.',
    );
  }

  if (!passwordResponse.ok) {
    if (
      passwordResponse.status === 400
      || passwordResponse.status === 401
      || passwordResponse.status === 403
    ) {
      return apiError(
        400,
        'INVALID_PASSWORD',
        'Check your password and try again.',
      );
    }

    return apiError(
      503,
      'ACCOUNT_DELETE_UNAVAILABLE',
      'Account deletion is unavailable right now. Try again shortly.',
    );
  }

  let deleteResponse: Response;

  try {
    deleteResponse = await fetch(
      `${config.url}/auth/v1/admin/users/${encodeURIComponent(session.user.id)}`,
      {
        method: 'DELETE',
        headers: {
          apikey: secretKey,
          Authorization: `Bearer ${secretKey}`,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'ACCOUNT_DELETE_UNAVAILABLE',
      'Account deletion is unavailable right now. Try again shortly.',
    );
  }

  if (!deleteResponse.ok && deleteResponse.status !== 404) {
    console.error('Account deletion failed', {
      status: deleteResponse.status,
    });

    return apiError(
      502,
      'ACCOUNT_DELETE_FAILED',
      'We could not delete your account. Please try again later.',
    );
  }

  return Response.json({
    message: 'Account deleted.',
  });
}
