import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  requireVcApiAccess,
} from '@/lib/admin/vc-route';
import {
  createUploadSignature,
  getCloudinaryConfig,
} from '@/lib/cloudinary/server';

export const dynamic = 'force-dynamic';

const signRequestSchema = z.object({
  kind: z.enum([
    'buildings',
    'locations',
    'indoor-places',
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

  const access = await requireVcApiAccess();

  if (!access.ok) {
    return access.response;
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
