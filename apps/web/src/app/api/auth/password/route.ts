import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getDashboardPath,
} from '@/lib/auth/types';
import {
  getSupabaseAdminConfig,
  getSupabaseConfig,
} from '@/lib/supabase/config';
import {
  PASSWORD_POLICY_MESSAGE,
  passwordSchema as passwordValueSchema,
} from '@/lib/auth/password-policy';

export const dynamic = 'force-dynamic';

const passwordSchema = z.object({
  currentPassword: z.string()
    .min(1)
    .max(128),
  newPassword: passwordValueSchema,
});

async function handlePasswordChange(request: Request) {
  const config = getSupabaseConfig();
  const adminConfig = getSupabaseAdminConfig();

  if (!config || !adminConfig) {
    return apiError(
      503,
      'PASSWORD_SERVICE_NOT_CONFIGURED',
      'Password changes are not configured yet.',
    );
  }

  const session = await getSession();

  if (!session?.user.id || !session.user.email) {
    return apiError(
      401,
      'UNAUTHENTICATED',
      'Sign in to change your password.',
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Enter your current password and a new password.',
    );
  }

  const parsed = passwordSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      PASSWORD_POLICY_MESSAGE,
    );
  }

  let verifyResponse: Response;

  try {
    verifyResponse = await fetch(
      `${config.url}/auth/v1/token?grant_type=password`,
      {
        method: 'POST',
        headers: {
          apikey: config.key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: session.user.email,
          password: parsed.data.currentPassword,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'PASSWORD_SERVICE_UNAVAILABLE',
      'Password changes are unavailable right now. Try again shortly.',
    );
  }

  if (verifyResponse.status === 429) {
    return apiError(
      429,
      'RATE_LIMITED',
      'Too many attempts. Wait a little and try again.',
    );
  }

  if (!verifyResponse.ok) {
    if (
      verifyResponse.status === 400
      || verifyResponse.status === 401
      || verifyResponse.status === 403
    ) {
      return apiError(
        400,
        'INVALID_PASSWORD',
        'Check your current password and try again.',
      );
    }

    return apiError(
      503,
      'PASSWORD_SERVICE_UNAVAILABLE',
      'Password changes are unavailable right now. Try again shortly.',
    );
  }

  let updateResponse: Response;

  try {
    updateResponse = await fetch(
      `${config.url}/auth/v1/admin/users/${encodeURIComponent(session.user.id)}`,
      {
        method: 'PUT',
        headers: {
          apikey: adminConfig.key,
          Authorization: `Bearer ${adminConfig.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          password: parsed.data.newPassword,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'PASSWORD_SERVICE_UNAVAILABLE',
      'Password changes are unavailable right now. Try again shortly.',
    );
  }

  if (!updateResponse.ok) {
    return apiError(
      502,
      'PASSWORD_CHANGE_FAILED',
      'We could not update your password. Please try again later.',
    );
  }

  let profileResponse: Response;

  try {
    profileResponse = await fetch(
      `${adminConfig.url}/rest/v1/profiles?id=eq.${encodeURIComponent(session.user.id)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: adminConfig.key,
          Authorization: `Bearer ${adminConfig.key}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          must_change_password: false,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      502,
      'PASSWORD_CHANGE_INCOMPLETE',
      'Your password was changed, but we could not finish updating your account. Sign in with the new password and try again.',
    );
  }

  if (!profileResponse.ok) {
    return apiError(
      502,
      'PASSWORD_CHANGE_INCOMPLETE',
      'Your password was changed, but we could not finish updating your account. Sign in with the new password and try again.',
    );
  }

  await writeAuditEntry({
    category: 'auth',
    action: 'auth.password_changed',
    summary: 'Password changed',
    schoolId: session.user.schoolId,
    actorRole: session.user.role,
    actorId: session.user.id,
  });

  return Response.json({
    message: 'Password updated.',
    redirectTo: getDashboardPath(session.user.role) ?? '/home',
  });
}

export async function POST(request: Request) {
  return handlePasswordChange(request);
}

export async function PATCH(request: Request) {
  return handlePasswordChange(request);
}
