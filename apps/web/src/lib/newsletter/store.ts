import {
  adminRestHeaders,
} from '@/lib/admin/places';
import type {
  SupabaseConfig,
} from '@/lib/supabase/config';

export type NewsletterSubscriberRow = {
  id: string;
  email: string;
  status: 'pending' | 'confirmed' | 'unsubscribed';
  confirm_token: string;
  unsubscribe_token: string;
  consented_at: string;
  confirmed_at: string | null;
  unsubscribed_at: string | null;
  created_at: string;
  updated_at: string;
};

const SUBSCRIBER_SELECT =
  'id,email,status,confirm_token,unsubscribe_token,consented_at,' +
  'confirmed_at,unsubscribed_at,created_at,updated_at';

async function queryOne(
  config: SupabaseConfig,
  column: string,
  value: string,
): Promise<NewsletterSubscriberRow | null | 'unavailable'> {
  const params = new URLSearchParams({
    select: SUBSCRIBER_SELECT,
    [column]: `eq.${value}`,
    limit: '1',
  });

  try {
    const response = await fetch(
      `${config.url}/rest/v1/newsletter_subscribers?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!response.ok) {
      return 'unavailable';
    }

    const rows = (await response.json()) as NewsletterSubscriberRow[];

    return rows[0] ?? null;
  } catch {
    return 'unavailable';
  }
}

export function findSubscriberByEmail(
  config: SupabaseConfig,
  email: string,
) {
  return queryOne(config, 'email', email.toLowerCase());
}

export function findSubscriberByConfirmToken(
  config: SupabaseConfig,
  token: string,
) {
  return queryOne(config, 'confirm_token', token);
}

export function findSubscriberByUnsubscribeToken(
  config: SupabaseConfig,
  token: string,
) {
  return queryOne(config, 'unsubscribe_token', token);
}

export async function insertSubscriber(
  config: SupabaseConfig,
  row: {
    email: string;
    confirm_token: string;
    unsubscribe_token: string;
  },
): Promise<NewsletterSubscriberRow | null> {
  const params = new URLSearchParams({
    select: SUBSCRIBER_SELECT,
  });

  try {
    const response = await fetch(
      `${config.url}/rest/v1/newsletter_subscribers?${params.toString()}`,
      {
        method: 'POST',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify({
          email: row.email.toLowerCase(),
          status: 'pending',
          confirm_token: row.confirm_token,
          unsubscribe_token: row.unsubscribe_token,
          consented_at: new Date().toISOString(),
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!response.ok) {
      return null;
    }

    const rows = (await response.json()) as NewsletterSubscriberRow[];

    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function updateSubscriber(
  config: SupabaseConfig,
  id: string,
  patch: Record<string, unknown>,
): Promise<NewsletterSubscriberRow | null> {
  const params = new URLSearchParams({
    id: `eq.${id}`,
    select: SUBSCRIBER_SELECT,
  });

  try {
    const response = await fetch(
      `${config.url}/rest/v1/newsletter_subscribers?${params.toString()}`,
      {
        method: 'PATCH',
        headers: adminRestHeaders(config, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify(patch),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!response.ok) {
      return null;
    }

    const rows = (await response.json()) as NewsletterSubscriberRow[];

    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function deleteSubscriber(
  config: SupabaseConfig,
  id: string,
): Promise<void> {
  try {
    await fetch(
      `${config.url}/rest/v1/newsletter_subscribers?id=eq.${id}`,
      {
        method: 'DELETE',
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    // Best-effort cleanup after a failed confirmation email.
  }
}
