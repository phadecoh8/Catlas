import {
  NextResponse,
} from 'next/server';
import {
  z,
} from 'zod';
import {
  createClient,
} from '@/lib/supabase/server';

const signInSchema = z.object({
  email: z.string().trim()
    .email()
    .max(254),
  password: z.string().min(1)
    .max(128),
});

function signInFailure(
  reason: 'email_not_confirmed' | 'rate_limited' | 'unknown',
  status: number,
) {
  return NextResponse.json(
    {
      ok: false,
      reason,
    },
    {
      status,
    },
  );
}

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return signInFailure('unknown', 400);
  }

  const parsed = signInSchema.safeParse(payload);

  if (!parsed.success) {
    return signInFailure('unknown', 400);
  }

  try {
    const supabase = await createClient();
    const {
      error,
    } = await supabase.auth.signInWithPassword(parsed.data);

    if (!error) {
      return NextResponse.json({
        ok: true,
      });
    }

    if (
      error.code === 'email_not_confirmed'
      || /email not confirmed/i.test(error.message)
    ) {
      return signInFailure('email_not_confirmed', 401);
    }

    if (
      error.status === 429
      || error.code === 'over_request_rate_limit'
    ) {
      return signInFailure('rate_limited', 429);
    }

    return signInFailure('unknown', 401);
  } catch {
    return signInFailure('unknown', 503);
  }
}
