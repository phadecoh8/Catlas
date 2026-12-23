import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  checkGuestRateLimit,
} from '@/lib/api/rate-limit';

const guestPlacesQuerySchema = z.object({
  school_id: z.string()
    .uuid(),
});

export type GuestPlacesAccess =
  | {
    ok: true;
    schoolId: string;
  }
  | {
    ok: false;
    response: Response;
  };

export function requireGuestPlacesAccess(
  request: Request,
): GuestPlacesAccess {
  const limit = checkGuestRateLimit(request);

  if (limit.limited) {
    const response = apiError(
      429,
      'RATE_LIMITED',
      'Too many requests. Wait a moment and try again.',
    );

    response.headers.set(
      'Retry-After',
      String(limit.retryAfterSeconds),
    );

    return {
      ok: false,
      response,
    };
  }

  const params = new URL(request.url).searchParams;
  const parsed = guestPlacesQuerySchema.safeParse({
    school_id: params.get('school_id'),
  });

  if (!parsed.success) {
    return {
      ok: false,
      response: apiError(
        400,
        'INVALID_INPUT',
        'Choose a school to view campus places.',
      ),
    };
  }

  return {
    ok: true,
    schoolId: parsed.data.school_id,
  };
}
