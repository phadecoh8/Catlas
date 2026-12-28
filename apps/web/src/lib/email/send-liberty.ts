const SENDLIBERTY_ENDPOINT = 'https://sendliberty.com/api/send';

export type SendLibertyConfig = {
  apiKey: string;
  fromEmail: string;
};

export function getSendLibertyConfig(): SendLibertyConfig | null {
  const apiKey = process.env.SL_API_KEY?.trim();
  const fromEmail = process.env.SL_FROM_EMAIL?.trim();

  if (!apiKey || !fromEmail) {
    return null;
  }

  return {
    apiKey,
    fromEmail,
  };
}

export type SendLibertyPayload = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export type SendLibertyResult = {
  ok: boolean;
  status?: number;
  retryAfter?: number;
  error?: string;
};

function getSendLibertyFailureReason(
  status: number,
  responseText: string,
): string {
  const message = responseText.toLowerCase();

  if (message.includes('insufficient authentication scopes')) {
    return 'insufficient_authentication_scopes';
  }

  if (status === 401) {
    return 'invalid_api_key';
  }

  if (
    status === 403
    && (
      message.includes('sender')
      || message.includes('forbidden')
    )
  ) {
    return 'sender_forbidden';
  }

  if (status === 403) {
    return 'permission_denied';
  }

  if (status === 429) {
    return 'rate_limited';
  }

  return 'send_rejected';
}

export async function sendSendLibertyEmail(
  config: SendLibertyConfig,
  payload: SendLibertyPayload,
): Promise<SendLibertyResult> {
  let response: Response;

  try {
    response = await fetch(SENDLIBERTY_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        from: config.fromEmail,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        ...(payload.text ? {
          text: payload.text,
        } : {
        }),
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    console.error('Sendliberty email failed', {
      reason: 'network_error',
    });

    return {
      ok: false,
      error: 'network_error',
    };
  }

  if (!response.ok) {
    const retryAfter = response.headers.get('retry-after');
    let errorText = '';

    try {
      errorText = await response.text();
    } catch {
      errorText = '';
    }

    const error = getSendLibertyFailureReason(
      response.status,
      errorText,
    );
    const retryAfterSeconds = retryAfter ? Number(retryAfter) : undefined;

    console.error('Sendliberty email failed', {
      status: response.status,
      error,
    });

    return {
      ok: false,
      status: response.status,
      retryAfter: retryAfterSeconds
        && Number.isFinite(retryAfterSeconds)
        ? retryAfterSeconds
        : undefined,
      error,
    };
  }

  return {
    ok: true,
  };
}
