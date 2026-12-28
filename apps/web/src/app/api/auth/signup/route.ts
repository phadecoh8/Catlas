import {
  z,
} from 'zod';
import {
  getSupabaseAdminConfig,
  getSupabaseConfig,
} from '@/lib/supabase/config';
import {
  passwordSchema,
} from '@/lib/auth/password-policy';

const signupSchema = z.object({
  email: z.string().trim()
    .email()
    .max(254),
  password: passwordSchema,
  surname: z.string().trim()
    .min(1)
    .max(80),
  firstName: z.string().trim()
    .min(1)
    .max(80),
  phone: z.string().trim()
    .min(7)
    .max(24),
  schoolId: z.string().uuid(),
  facultyId: z.string().uuid(),
  departmentId: z.string().uuid(),
  level: z.number().int()
    .min(100)
    .max(800)
    .multipleOf(100),
  jambRegNo: z.string().trim()
    .max(32)
    .optional(),
  matricNo: z.string().trim()
    .max(32)
    .optional(),
  consent: z.literal(true),
});

type SignupRateLimitReason =
  | 'email_rate_limit'
  | 'request_rate_limit'
  | 'user_cooldown'
  | 'unknown_rate_limit';

type SignupFailureReason =
  | 'existing_account'
  | 'email_delivery_failed'
  | 'invalid_signup'
  | 'supabase_rejected';

function getSignupFailureReason(payload: unknown): SignupFailureReason {
  if (!payload || typeof payload !== 'object') {
    return 'supabase_rejected';
  }

  const error = payload as Record<string, unknown>;
  const codeValues = [
    error.error_code,
    error.code,
  ];
  const code = codeValues.find((value): value is string => {
    return typeof value === 'string';
  })?.toLowerCase() ?? '';
  const messageValues = [
    error.message,
    error.msg,
    error.error,
  ];
  const message = messageValues
    .filter((value): value is string => typeof value === 'string')
    .join(' ')
    .toLowerCase();

  if (
    code.includes('user_already')
    || code.includes('email_exists')
    || message.includes('already registered')
  ) {
    return 'existing_account';
  }

  if (
    code.includes('email_provider')
    || code.includes('sending_email')
    || (
      message.includes('email')
      && (
        message.includes('send')
        || message.includes('hook')
        || message.includes('delivery')
      )
    )
  ) {
    return 'email_delivery_failed';
  }

  if (
    code.includes('invalid')
    || message.includes('invalid')
    || message.includes('password')
  ) {
    return 'invalid_signup';
  }

  return 'supabase_rejected';
}

function getSignupRateLimitReason(
  payload: unknown,
): SignupRateLimitReason {
  if (!payload || typeof payload !== 'object') {
    return 'unknown_rate_limit';
  }

  const error = payload as Record<string, unknown>;
  const codeValues = [
    error.error_code,
    error.code,
  ];
  const code = codeValues.find((value): value is string => {
    return typeof value === 'string';
  })?.toLowerCase() ?? '';
  const messageValues = [
    error.message,
    error.msg,
    error.error,
  ];
  const message = messageValues
    .filter((value): value is string => typeof value === 'string')
    .join(' ')
    .toLowerCase();

  if (
    code.includes('email_send_rate')
    || message.includes('email rate limit')
    || message.includes('email sending limit')
  ) {
    return 'email_rate_limit';
  }

  if (
    message.includes('security purposes')
    || message.includes('only request this after')
    || message.includes('too soon')
  ) {
    return 'user_cooldown';
  }

  if (
    code.includes('request_rate_limit')
    || message.includes('rate limit')
    || message.includes('too many requests')
  ) {
    return 'request_rate_limit';
  }

  return 'unknown_rate_limit';
}

function getClientIp(request: Request): string | null {
  const forwardedFor = request.headers.get('x-forwarded-for');
  const firstForwardedIp = forwardedFor?.split(',')[0]?.trim();

  return firstForwardedIp || request.headers.get('x-real-ip')?.trim() || null;
}

export async function POST(request: Request) {
  const publicConfig = getSupabaseConfig();
  const adminConfig = getSupabaseAdminConfig();
  const config = adminConfig ?? publicConfig;
  if (!config) {
    return Response.json(
      {
        error: 'Account creation is not configured yet.',
      },
      {
        status: 503,
      },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json(
      {
        error: 'Enter valid account details.',
      },
      {
        status: 400,
      },
    );
  }

  const parsed = signupSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json(
      {
        error: 'Check the account details and try again.',
      },
      {
        status: 400,
      },
    );
  }

  const {
    data,
  } = parsed;

  try {
    const clientIp = getClientIp(request);
    const headers: Record<string, string> = {
      apikey: config.key,
      'Content-Type': 'application/json',
    };

    if (adminConfig && clientIp) {
      headers['Sb-Forwarded-For'] = clientIp;
    }

    const response = await fetch(
      `${config.url}/auth/v1/signup`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email: data.email,
          password: data.password,
          data: {
            account_type: 'student',
            surname: data.surname,
            first_name: data.firstName,
            phone: data.phone,
            school_id: data.schoolId,
            faculty_id: data.facultyId,
            department_id: data.departmentId,
            level: data.level,
            jamb_reg_no: data.jambRegNo || null,
            matric_no: data.matricNo || null,
            consented_at: new Date().toISOString(),
          },
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );

    if (response.status === 429) {
      const errorPayload: unknown = await response.json().catch(() => null);
      const reason = getSignupRateLimitReason(errorPayload);

      console.warn('Supabase signup request was rate limited', {
        reason,
      });

      return Response.json(
        {
          error: reason === 'email_rate_limit'
            ? 'Too many verification emails were requested. Wait before trying again.'
            : reason === 'user_cooldown'
              ? 'A signup email was requested recently. Wait before trying again.'
              : reason === 'request_rate_limit'
                ? 'Too many signup requests came from this network. Wait before trying again.'
                : 'Signup is temporarily rate-limited. Wait a little and try again.',
          reason,
        },
        {
          status: 429,
        },
      );
    }

    if (!response.ok) {
      const errorPayload: unknown = await response.json().catch(() => null);
      const reason = getSignupFailureReason(errorPayload);

      console.warn('Supabase signup request failed', {
        status: response.status,
        reason,
      });

      return Response.json(
        {
          error: 'We could not create the account. Check your details.',
        },
        {
          status: 400,
        },
      );
    }

    return Response.json(
      {
        message: 'Check your email for a verification code.',
      },
      {
        status: 201,
      },
    );
  } catch {
    return Response.json(
      {
        error: 'The account service is unavailable. Try again shortly.',
      },
      {
        status: 503,
      },
    );
  }
}
