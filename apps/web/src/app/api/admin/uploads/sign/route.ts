import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  requireContentPosterApi,
} from '@/lib/admin/content-route';
import {
  requireFounderApi,
} from '@/lib/founder/route';
import {
  readSessionLock,
  sessionLockedResponse,
} from '@/lib/admin/content';
import {
  getSession,
} from '@/lib/auth/session';
import {
  createUploadSignature,
  getCloudinaryConfig,
} from '@/lib/cloudinary/server';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const signRequestSchema = z.object({
  kind: z.enum([
    'buildings',
    'locations',
    'indoor-places',
    'event-banners',
    'announcement-banners',
    'newsletter-covers',
    'avatars',
  ]),
});

export async function POST(request: Request) {
  const cloudinary = getCloudinaryConfig();

  if (!cloudinary) {
    return apiError(
      503,
      'UPLOADS_NOT_CONFIGURED',
      'Photo uploads are not configured yet.',
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the photo upload request and try again.',
    );
  }

  const parsed = signRequestSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Check the photo upload request and try again.',
    );
  }

  if (parsed.data.kind === 'avatars') {
    const session = await getSession();

    if (!session?.user.id || session.user.provider !== 'supabase') {
      return apiError(
        401,
        'UNAUTHENTICATED',
        'Sign in to upload a profile photo.',
      );
    }

    const signature = createUploadSignature(cloudinary, {
      kind: 'avatars',
      userId: session.user.id,
    });

    return Response.json(signature, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }

  if (parsed.data.kind === 'newsletter-covers') {
    const access = await requireFounderApi();

    if (!access.ok) {
      return access.response;
    }

    const signature = createUploadSignature(cloudinary, {
      kind: 'newsletter-covers',
    });

    return Response.json(signature, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }

  if (
    parsed.data.kind === 'event-banners'
    || parsed.data.kind === 'announcement-banners'
  ) {
    const config = getSupabaseAdminConfig();

    if (!config) {
      return apiError(
        503,
        'CONTENT_NOT_CONFIGURED',
        'Campus content is not configured yet.',
      );
    }

    const access = await requireContentPosterApi();

    if (!access.ok) {
      return access.response;
    }

    const lock = await readSessionLock(config, access.scope.schoolId);

    if (!lock.ok) {
      return apiError(lock.status, lock.code, lock.message);
    }

    if (lock.locked) {
      return sessionLockedResponse();
    }

    const signature = createUploadSignature(cloudinary, {
      schoolId: access.scope.schoolId,
      kind: parsed.data.kind,
    });

    return Response.json(signature, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }

  const access = await requireSchoolApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const signature = createUploadSignature(cloudinary, {
    schoolId: access.schoolId,
    kind: parsed.data.kind,
  });

  return Response.json(signature, {
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}
