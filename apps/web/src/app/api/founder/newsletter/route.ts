import {
  apiError,
} from '@/lib/api/errors';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  requireFounderApi,
} from '@/lib/founder/route';
import {
  getSupabaseAdminConfig,
  type SupabaseConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

type SubscriberRow = {
  id: string;
  email: string;
  status: 'pending' | 'confirmed' | 'unsubscribed';
  consented_at: string;
  confirmed_at: string | null;
  unsubscribed_at: string | null;
  created_at: string;
};

async function countStatus(
  config: SupabaseConfig,
  status?: string,
): Promise<number | null> {
  const params = new URLSearchParams({
    select: 'id',
    limit: '1',
  });

  if (status) {
    params.set('status', `eq.${status}`);
  }

  try {
    const response = await fetch(
      `${config.url}/rest/v1/newsletter_subscribers?${params.toString()}`,
      {
        method: 'HEAD',
        headers: adminRestHeaders(config, {
          Prefer: 'count=exact',
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!response.ok) {
      return null;
    }

    const range = response.headers.get('content-range');
    const total = range?.split('/')[1];

    if (!total || total === '*') {
      return null;
    }

    const count = Number.parseInt(total, 10);

    return Number.isFinite(count) ? count : null;
  } catch {
    return null;
  }
}

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'NEWSLETTER_NOT_CONFIGURED',
      'Newsletter subscribers are not configured yet.',
    );
  }

  const access = await requireFounderApi();

  if (!access.ok) {
    return access.response;
  }

  const listParams = new URLSearchParams({
    select:
      'id,email,status,consented_at,confirmed_at,unsubscribed_at,created_at',
    order: 'created_at.desc',
    limit: '500',
  });
  const [total, confirmed, pending, unsubscribed, listResponse] =
    await Promise.all([
      countStatus(config),
      countStatus(config, 'confirmed'),
      countStatus(config, 'pending'),
      countStatus(config, 'unsubscribed'),
      fetch(
        `${config.url}/rest/v1/newsletter_subscribers?` +
        listParams.toString(),
        {
          headers: adminRestHeaders(config),
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
        },
      ).catch(() => null),
    ]);

  if (
    total === null
    || confirmed === null
    || pending === null
    || unsubscribed === null
    || !listResponse
    || !listResponse.ok
  ) {
    return apiError(
      502,
      'NEWSLETTER_QUERY_FAILED',
      'We could not load newsletter subscribers.',
    );
  }

  const rows = (await listResponse.json()) as SubscriberRow[];

  return Response.json(
    {
      counts: {
        total,
        confirmed,
        pending,
        unsubscribed,
      },
      items: rows.map((row) => {
        return {
          id: row.id,
          email: row.email,
          status: row.status,
          subscribedAt: row.consented_at,
          confirmedAt: row.confirmed_at,
          unsubscribedAt: row.unsubscribed_at,
        };
      }),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
