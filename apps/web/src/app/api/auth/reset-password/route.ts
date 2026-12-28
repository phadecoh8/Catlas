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

const resetPasswordSchema = z.object({
  newPassword: passwordValueSchema,
});

export async function POST(request: Request) {
  const config = getSupabaseConfig();
  const adminConfig = getSupabaseAdminConfig();

  if (!config || !adminConfig) {
    return apiError(
      503,
      'PASSWORD_SERVICE_NOT_CONFIGURED',
      'Password reset is not configured yet.',
    );
  }

  const session = await getSession();

  if (!session?.user.id) {
    return apiError(
      401,
      'UNAUTHENTICATED',
      'Verify your reset code before changing your password.',
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Enter a new password.',
    );
  }

  const parsed = resetPasswordSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      PASSWORD_POLICY_MESSAGE,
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
      'Password reset is unavailable right now. Try again shortly.',
    );
  }

  if (!updateResponse.ok) {
    return apiError(
      502,
      'PASSWORD_RESET_FAILED',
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
      'PASSWORD_RESET_INCOMPLETE',
      'Your password was changed, but we could not finish updating your account. Sign in with the new password and try again.',
    );
  }

  if (!profileResponse.ok) {
    return apiError(
      502,
      'PASSWORD_RESET_INCOMPLETE',
      'Your password was changed, but we could not finish updating your account. Sign in with the new password and try again.',
    );
  }

  await writeAuditEntry({
    category: 'auth',
    action: 'auth.password_reset',
    summary: 'Password reset',
    schoolId: session.user.schoolId,
    actorRole: session.user.role,
    actorId: session.user.id,
  });

  return Response.json({
    message: 'Password updated.',
    redirectTo: getDashboardPath(session.user.role) ?? '/home',
  });
}
