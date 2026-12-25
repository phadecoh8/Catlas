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
  buildNewsletterUnsubscribeLink,
  buildSiteUrl,
  getNewsletterEmailConfig,
  sendNewsletterEmail,
} from '@/lib/newsletter/email';
import {
  getSupabaseAdminConfig,
  type SupabaseConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const sendSchema = z.object({
  title: z.string()
    .trim()
    .max(160)
    .optional()
    .default(''),
  subject: z.string()
    .trim()
    .min(1)
    .max(200),
  previewText: z.string()
    .trim()
    .max(300)
    .optional()
    .default(''),
  body: z.string()
    .trim()
    .min(1)
    .max(200_000),
  coverImageUrl: z.string()
    .trim()
    .max(500)
    .refine((value) => {
      if (!value) {
        return true;
      }

      try {
        const url = new URL(value);

        return url.protocol === 'https:';
      } catch {
        return false;
      }
    }, 'Enter a valid cover image URL.')
    .optional()
    .default(''),
});

type ConfirmedSubscriber = {
  email: string;
  unsubscribe_token: string;
};

async function loadConfirmedSubscribers(
  config: SupabaseConfig,
): Promise<ConfirmedSubscriber[] | null> {
  const subscribers: ConfirmedSubscriber[] = [];
  const pageSize = 1000;

  for (let offset = 0; offset < 10_000; offset += pageSize) {
    const params = new URLSearchParams({
      select: 'email,unsubscribe_token',
      status: 'eq.confirmed',
      order: 'created_at.asc',
      limit: String(pageSize),
      offset: String(offset),
    });
    let response: Response;

    try {
      response = await fetch(
        `${config.url}/rest/v1/newsletter_subscribers?${params.toString()}`,
        {
          headers: adminRestHeaders(config),
          cache: 'no-store',
          signal: AbortSignal.timeout(15_000),
        },
      );
    } catch {
      return null;
    }

    if (!response.ok) {
      return null;
    }

    const rows = (await response.json()) as ConfirmedSubscriber[];

    subscribers.push(...rows);

    if (rows.length < pageSize) {
      break;
    }
  }

  return subscribers;
}

export async function POST(request: Request) {
  const config = getSupabaseAdminConfig();
  const emailConfig = getNewsletterEmailConfig();

  if (!config) {
    return apiError(
      503,
      'NEWSLETTER_NOT_CONFIGURED',
      'Newsletter subscribers are not configured yet.',
    );
  }

  if (!emailConfig) {
    return apiError(
      503,
      'NEWSLETTER_EMAIL_NOT_CONFIGURED',
      'Newsletter email delivery is not configured yet.',
    );
  }

  const access = await requireFounderApi();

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
      'Check the newsletter content and try again.',
    );
  }

  const parsed = sendSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Add a subject and newsletter content before sending.',
    );
  }

  const subscribers = await loadConfirmedSubscribers(config);

  if (!subscribers) {
    return apiError(
      502,
      'NEWSLETTER_QUERY_FAILED',
      'We could not load confirmed subscribers.',
    );
  }

  if (subscribers.length === 0) {
    return apiError(
      400,
      'NO_SUBSCRIBERS',
      'There are no confirmed newsletter subscribers yet.',
    );
  }

  const siteUrl = buildSiteUrl(request);
  const input = parsed.data;
  let sent = 0;
  let failed = 0;

  for (let index = 0; index < subscribers.length; index += 5) {
    const batch = subscribers.slice(index, index + 5);
    const results = await Promise.all(
      batch.map((subscriber) => {
        return sendNewsletterEmail(emailConfig, {
          toEmail: subscriber.email,
          title: input.title || 'Catlas newsletter',
          subject: input.subject,
          previewText: input.previewText,
          body: input.body,
          actionLink: buildNewsletterUnsubscribeLink(
            siteUrl,
            subscriber.unsubscribe_token,
          ),
          actionLabel: 'Unsubscribe',
          footerText:
            'You are receiving this email because you confirmed a ' +
            'subscription to Catlas newsletter updates.',
          coverImageUrl: input.coverImageUrl || null,
        });
      }),
    );

    for (const ok of results) {
      if (ok) {
        sent += 1;
      } else {
        failed += 1;
      }
    }
  }

  const logged = await writeAuditEntry({
    category: 'admin_action',
    severity: failed > 0 ? 'warn' : 'info',
    result: sent > 0 ? 'ok' : 'failed',
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'newsletter.sent',
    summary: `Sent newsletter to ${sent} subscribers (${failed} failed)`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'newsletter.sent',
    });
  }

  if (sent === 0) {
    return apiError(
      502,
      'NEWSLETTER_SEND_FAILED',
      'The newsletter could not be delivered. Try again later.',
    );
  }

  return Response.json(
    {
      sent,
      failed,
      total: subscribers.length,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
