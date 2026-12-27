import {
  z,
} from 'zod';
import {
  getSupabaseAdminConfig,
  getSupabaseConfig,
} from '@/lib/supabase/config';

const signupSchema = z.object({
  email: z.string().trim()
    .email()
    .max(254),
  password: z.string().min(12)
    .max(128),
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
      const errorPayload = await response.json().catch(() => null) as {
        code?: string;
      } | null;
      const errorCode = errorPayload?.code ?? 'rate_limited';

      console.warn('Supabase signup request was rate limited', {
        code: errorCode,
      });

      return Response.json(
        {
          error: errorCode === 'over_email_send_rate_limit'
            ? 'Too many verification emails were requested. Wait before trying again.'
            : 'Too many signup attempts came from this network. Wait a few minutes and try again.',
        },
        {
          status: 429,
        },
      );
    }

    if (!response.ok) {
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
