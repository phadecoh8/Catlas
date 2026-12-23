import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSession,
} from '@/lib/auth/session';
import {
  destroyAvatarAsset,
} from '@/lib/cloudinary/server';
import {
  getSupabaseAdminConfig,
  getSupabaseConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const deleteAccountSchema = z.object({
  confirmation: z.literal('delete account'),
  password: z.string()
    .min(1)
    .max(128),
});

function getSecretKey(): string | null {
  const key = process.env.SUPABASE_SECRET_KEY
    ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  return key?.trim() || null;
}

function accountUpdateError(
  code: string,
  message: string,
) {
  return apiError(400, code, message);
}

export async function PATCH(request: Request) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'ACCOUNT_NOT_CONFIGURED',
      'Account updates are not configured yet.',
    );
  }

  const session = await getSession();

  if (!session?.user.id || session.user.provider !== 'supabase') {
    return apiError(
      401,
      'UNAUTHENTICATED',
      'Sign in to update your account.',
    );
  }

  if (session.user.mustChangePassword) {
    return apiError(
      403,
      'PASSWORD_CHANGE_REQUIRED',
      'Change your temporary password before updating your account.',
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check your account details and try again.',
    );
  }

  if (!payload || typeof payload !== 'object') {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check your account details and try again.',
    );
  }

  const candidate = payload as Record<string, unknown>;
  const allowedKeys = new Set([
    'firstName',
    'surname',
    'avatarUrl',
    'avatarPublicId',
  ]);

  if (
    Object.keys(candidate).some((key) => {
      return !allowedKeys.has(key);
    })
  ) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check your account details and try again.',
    );
  }

  const firstName = candidate.firstName;
  const surname = candidate.surname;
  const avatarUrl = candidate.avatarUrl;
  const avatarPublicId = candidate.avatarPublicId;
  const hasAvatar = avatarUrl !== undefined || avatarPublicId !== undefined;
  const hasName = firstName !== undefined || surname !== undefined;

  if (!hasAvatar && !hasName) {
    return accountUpdateError(
      'INVALID_INPUT',
      'Choose something to update and try again.',
    );
  }

  if (hasName) {
    if (
      typeof firstName === 'string'
      && (firstName.trim().length === 0 || firstName.trim().length > 80)
    ) {
      return accountUpdateError(
        'INVALID_INPUT',
        'Enter a first name of 80 characters or fewer.',
      );
    }

    if (
      typeof surname === 'string'
      && (surname.trim().length === 0 || surname.trim().length > 80)
    ) {
      return accountUpdateError(
        'INVALID_INPUT',
        'Enter a surname of 80 characters or fewer.',
      );
    }

    if (
      (firstName !== undefined && typeof firstName !== 'string')
      || (surname !== undefined && typeof surname !== 'string')
    ) {
      return accountUpdateError(
        'INVALID_INPUT',
        'Check your name details and try again.',
      );
    }
  }

  if (hasAvatar) {
    const urlOk = avatarUrl === null
      || (
        typeof avatarUrl === 'string'
        && avatarUrl.startsWith('https://')
        && avatarUrl.length <= 500
        && z.string().url()
          .safeParse(avatarUrl).success
      );
    const publicIdOk = avatarPublicId === null
      || (
        typeof avatarPublicId === 'string'
        && avatarPublicId.startsWith(`catlas/avatars/${session.user.id}/`)
        && avatarPublicId.length <= 255
      );

    if (!urlOk || !publicIdOk) {
      return accountUpdateError(
        'INVALID_INPUT',
        'Upload your profile photo again and retry.',
      );
    }

    if ((avatarUrl === null) !== (avatarPublicId === null)) {
      return accountUpdateError(
        'INVALID_INPUT',
        'Upload your profile photo again and retry.',
      );
    }
  }

  const currentParams = new URLSearchParams({
    select: 'avatar_public_id',
    id: `eq.${session.user.id}`,
    limit: '1',
  });
  let oldPublicId: string | null = null;

  try {
    const currentResponse = await fetch(
      `${config.url}/rest/v1/profiles?${currentParams.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!currentResponse.ok) {
      return apiError(
        502,
        'ACCOUNT_UPDATE_FAILED',
        'We could not update your account. Please try again later.',
      );
    }

    const currentRows = (await currentResponse.json()) as Array<{
      avatar_public_id: string | null;
    }>;

    oldPublicId = currentRows[0]?.avatar_public_id ?? null;
  } catch {
    return apiError(
      503,
      'ACCOUNT_UNAVAILABLE',
      'Account updates are unavailable right now. Try again shortly.',
    );
  }

  const updates: Record<string, string | null> = {
  };

  if (typeof firstName === 'string') {
    updates.first_name = firstName.trim();
  }

  if (typeof surname === 'string') {
    updates.surname = surname.trim();
  }

  if (hasAvatar) {
    updates.avatar_url = avatarUrl as string | null;
    updates.avatar_public_id = avatarPublicId as string | null;
  }

  const updateParams = new URLSearchParams({
    id: `eq.${session.user.id}`,
    select: 'first_name,surname,avatar_url',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/profiles?${updateParams.toString()}`,
      {
        method: 'PATCH',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify(updates),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'ACCOUNT_UNAVAILABLE',
      'Account updates are unavailable right now. Try again shortly.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'ACCOUNT_UPDATE_FAILED',
      'We could not update your account. Please try again later.',
    );
  }

  const rows = (await response.json()) as Array<{
    first_name: string | null;
    surname: string | null;
    avatar_url: string | null;
  }>;
  const row = rows[0];

  if (!row) {
    return apiError(
      502,
      'ACCOUNT_UPDATE_FAILED',
      'We could not update your account. Please try again later.',
    );
  }

  const nextPublicId = avatarPublicId as string | null | undefined;

  if (
    hasAvatar
    && oldPublicId
    && oldPublicId !== nextPublicId
  ) {
    await destroyAvatarAsset(oldPublicId, session.user.id);
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: session.user.schoolId,
    actorRole: session.user.role,
    actorId: session.user.id,
    action: hasAvatar ? 'account.photo_updated' : 'account.profile_updated',
    summary: hasAvatar ? 'Updated profile photo' : 'Updated profile name',
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'account.updated',
      userId: session.user.id,
    });
  }

  return Response.json(
    {
      profile: {
        firstName: row.first_name?.trim() ?? '',
        surname: row.surname?.trim() ?? '',
        avatarUrl: row.avatar_url?.trim() ?? '',
      },
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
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
