import {
  randomBytes,
} from 'node:crypto';
import {
  z,
} from 'zod';
import {
  buildNewsletterConfirmLink,
  buildSiteUrl,
  getNewsletterEmailConfig,
  sendNewsletterEmail,
} from '@/lib/newsletter/email';
import {
  deleteSubscriber,
  findSubscriberByEmail,
  insertSubscriber,
  updateSubscriber,
} from '@/lib/newsletter/store';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const newsletterSchema = z.object({
  email: z.string()
    .trim()
    .email()
    .max(254),
  consent: z.literal(true),
  website: z.string()
    .max(200)
    .optional()
    .default(''),
  startedAt: z.number()
    .int()
    .positive(),
});

const requestLimit = 5;
const requestWindowMs = 60 * 60 * 1000;
const requestsByAddress = new Map<
  string,
  {
    count: number;
    expiresAt: number;
  }
>();

function isRateLimited(request: Request): boolean {
  const now = Date.now();
  const address =
    request.headers.get('x-real-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';

  for (const [storedAddress, record] of requestsByAddress) {
    if (record.expiresAt <= now) {
      requestsByAddress.delete(storedAddress);
    }
  }

  const current = requestsByAddress.get(address);

  if (!current || current.expiresAt <= now) {
    requestsByAddress.set(address, {
      count: 1,
      expiresAt: now + requestWindowMs,
    });

    return false;
  }

  if (current.count >= requestLimit) {
    return true;
  }

  current.count += 1;

  return false;
}

function newToken(): string {
  return randomBytes(24).toString('base64url');
}

async function sendConfirmation(
  emailConfig: NonNullable<ReturnType<typeof getNewsletterEmailConfig>>,
  siteUrl: string,
  email: string,
  token: string,
): Promise<boolean> {
  return sendNewsletterEmail(emailConfig, {
    toEmail: email,
    title: 'Confirm your Catlas newsletter subscription',
    subject: 'Confirm your Catlas newsletter subscription',
    previewText: 'Confirm your email to get Catlas updates.',
    body:
      'Confirm your email address to join the Catlas newsletter for ' +
      'product updates, campus news and launch announcements.',
    actionLink: buildNewsletterConfirmLink(siteUrl, token),
    actionLabel: 'Confirm subscription',
    footerText:
      'If you did not request this email, you can ignore it and you will ' +
      'not be subscribed.',
  });
}

export async function POST(request: Request) {
  if (isRateLimited(request)) {
    return Response.json(
      {
        message: 'Too many attempts. Please try again later.',
      },
      {
        status: 429,
        headers: {
          'Retry-After': '3600',
        },
      },
    );
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return Response.json(
      {
        message: 'Please check the form and try again.',
      },
      {
        status: 400,
      },
    );
  }

  const parsed = newsletterSchema.safeParse(payload);

  if (!parsed.success) {
    return Response.json(
      {
        message: 'Enter a valid email address and accept the privacy terms.',
      },
      {
        status: 400,
      },
    );
  }

  const submission = parsed.data;

  if (submission.website) {
    return Response.json({
      message: 'Check your inbox to confirm your subscription.',
    });
  }

  if (Date.now() - submission.startedAt < 1000) {
    return Response.json(
      {
        message: 'Please take a moment to review the form before submitting.',
      },
      {
        status: 400,
      },
    );
  }

  const config = getSupabaseAdminConfig();
  const emailConfig = getNewsletterEmailConfig();

  if (!config || !emailConfig) {
    return Response.json(
      {
        message: 'Newsletter sign-up is not configured yet.',
      },
      {
        status: 503,
      },
    );
  }

  const email = submission.email.toLowerCase();
  const siteUrl = buildSiteUrl(request);
  const existing = await findSubscriberByEmail(config, email);

  if (existing === 'unavailable') {
    return Response.json(
      {
        message: 'Newsletter sign-up is unavailable right now. Try again.',
      },
      {
        status: 502,
      },
    );
  }

  if (existing?.status === 'confirmed') {
    return Response.json(
      {
        message: 'This email is already subscribed to the newsletter.',
      },
      {
        status: 409,
      },
    );
  }

  if (existing?.status === 'pending') {
    await updateSubscriber(config, existing.id, {
      consented_at: new Date().toISOString(),
    });
    const sent = await sendConfirmation(
      emailConfig,
      siteUrl,
      email,
      existing.confirm_token,
    );

    if (!sent) {
      return Response.json(
        {
          message: 'We could not send the confirmation email. Try again.',
        },
        {
          status: 502,
        },
      );
    }

    return Response.json({
      message: 'Check your inbox to confirm your subscription.',
    });
  }

  const confirmToken = newToken();
  const unsubscribeToken = newToken();

  if (existing?.status === 'unsubscribed') {
    const updated = await updateSubscriber(config, existing.id, {
      status: 'pending',
      confirm_token: confirmToken,
      unsubscribe_token: unsubscribeToken,
      consented_at: new Date().toISOString(),
      confirmed_at: null,
      unsubscribed_at: null,
    });

    if (!updated) {
      return Response.json(
        {
          message: 'Newsletter sign-up is unavailable right now. Try again.',
        },
        {
          status: 502,
        },
      );
    }

    const sent = await sendConfirmation(
      emailConfig,
      siteUrl,
      email,
      confirmToken,
    );

    if (!sent) {
      return Response.json(
        {
          message: 'We could not send the confirmation email. Try again.',
        },
        {
          status: 502,
        },
      );
    }

    return Response.json({
      message: 'Check your inbox to confirm your subscription.',
    });
  }

  const created = await insertSubscriber(config, {
    email,
    confirm_token: confirmToken,
    unsubscribe_token: unsubscribeToken,
  });

  if (!created) {
    return Response.json(
      {
        message: 'Newsletter sign-up is unavailable right now. Try again.',
      },
      {
        status: 502,
      },
    );
  }

  const sent = await sendConfirmation(
    emailConfig,
    siteUrl,
    email,
    confirmToken,
  );

  if (!sent) {
    await deleteSubscriber(config, created.id);

    return Response.json(
      {
        message: 'We could not send the confirmation email. Try again.',
      },
      {
        status: 502,
      },
    );
  }

  return Response.json({
    message: 'Check your inbox to confirm your subscription.',
  });
}
