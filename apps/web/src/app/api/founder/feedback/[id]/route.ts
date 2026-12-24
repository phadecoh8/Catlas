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
  requireFounderApi,
} from '@/lib/founder/route';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type FeedbackStudentRow = {
  id: string;
  school_id: string;
  user_id: string;
  profiles: {
    role: string | null;
    school_id: string | null;
  } | {
    role: string | null;
    school_id: string | null;
  }[] | null;
};

const idSchema = z.string()
  .uuid();

const levelSchema = z.object({
  level: z.number()
    .int()
    .min(100)
    .max(800)
    .multipleOf(100),
});

function firstProfile(
  profiles: FeedbackStudentRow['profiles'],
): {
  role: string | null;
  school_id: string | null;
} | null {
  if (Array.isArray(profiles)) {
    return profiles[0] ?? null;
  }

  return profiles;
}

export async function PATCH(
  request: Request,
  context: RouteContext,
) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'FEEDBACK_NOT_CONFIGURED',
      'Feedback is not configured yet.',
    );
  }

  const access = await requireFounderApi();

  if (!access.ok) {
    return access.response;
  }

  const {
    id,
  } = await context.params;

  if (!idSchema.safeParse(id).success) {
    return apiError(
      404,
      'FEEDBACK_NOT_FOUND',
      'Feedback not found.',
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Choose a valid student level.',
    );
  }

  const parsed = levelSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Choose a valid student level.',
    );
  }

  const lookupParams = new URLSearchParams({
    select: 'id,school_id,user_id,profiles(role,school_id)',
    id: `eq.${id}`,
    limit: '1',
  });
  let lookupResponse: Response;

  try {
    lookupResponse = await fetch(
      `${config.url}/rest/v1/feedback?${lookupParams.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'FEEDBACK_UNAVAILABLE',
      'Feedback is unavailable right now. Try again shortly.',
    );
  }

  if (!lookupResponse.ok) {
    return apiError(
      502,
      'FEEDBACK_QUERY_FAILED',
      'We could not load feedback. Please try again later.',
    );
  }

  const lookupRows = (await lookupResponse.json()) as FeedbackStudentRow[];
  const feedbackRow = lookupRows[0];

  if (!feedbackRow) {
    return apiError(
      404,
      'FEEDBACK_NOT_FOUND',
      'Feedback not found.',
    );
  }

  const profile = firstProfile(feedbackRow.profiles);

  if (
    !profile
    || profile.role !== 'student'
    || profile.school_id !== feedbackRow.school_id
  ) {
    return apiError(
      404,
      'FEEDBACK_NOT_FOUND',
      'Feedback not found.',
    );
  }

  const updateParams = new URLSearchParams({
    select: 'id,level',
    id: `eq.${feedbackRow.user_id}`,
    school_id: `eq.${feedbackRow.school_id}`,
    role: 'eq.student',
  });
  let updateResponse: Response;

  try {
    updateResponse = await fetch(
      `${config.url}/rest/v1/profiles?${updateParams.toString()}`,
      {
        method: 'PATCH',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify({
          level: parsed.data.level,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'FEEDBACK_UNAVAILABLE',
      'Feedback is unavailable right now. Try again shortly.',
    );
  }

  if (!updateResponse.ok) {
    return apiError(
      502,
      'LEVEL_UPDATE_FAILED',
      'We could not correct the student level. Please try again later.',
    );
  }

  const updatedRows = (await updateResponse.json()) as Array<{
    id: string;
    level: number | null;
  }>;

  if (updatedRows.length === 0) {
    return apiError(
      404,
      'FEEDBACK_NOT_FOUND',
      'Feedback not found.',
    );
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    schoolId: feedbackRow.school_id,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'feedback.level_corrected',
    summary:
      `Corrected student level for feedback ${id} to ${parsed.data.level}`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'feedback.level_corrected',
      feedbackId: id,
    });
  }

  return Response.json(
    {
      feedbackId: id,
      level: parsed.data.level,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
