import {
  NextResponse,
} from 'next/server';
import {
  findSubscriberByUnsubscribeToken,
  updateSubscriber,
} from '@/lib/newsletter/store';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

function resultRedirect(request: Request, status: string) {
  return NextResponse.redirect(
    new URL(`/newsletter/unsubscribed?status=${status}`, request.url),
    303,
  );
}

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get('token')?.trim();

  if (!token) {
    return resultRedirect(request, 'missing');
  }

  if (token.length > 200 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return resultRedirect(request, 'invalid');
  }

  const config = getSupabaseAdminConfig();

  if (!config) {
    return resultRedirect(request, 'unavailable');
  }

  const subscriber = await findSubscriberByUnsubscribeToken(config, token);

  if (subscriber === 'unavailable') {
    return resultRedirect(request, 'unavailable');
  }

  if (!subscriber) {
    return resultRedirect(request, 'invalid');
  }

  if (subscriber.status === 'unsubscribed') {
    return resultRedirect(request, 'success');
  }

  const updated = await updateSubscriber(config, subscriber.id, {
    status: 'unsubscribed',
    unsubscribed_at: new Date().toISOString(),
  });

  return resultRedirect(
    request,
    updated ? 'success' : 'unavailable',
  );
}
