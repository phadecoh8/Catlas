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

export async function sendSendLibertyEmail(
  config: SendLibertyConfig,
  payload: SendLibertyPayload,
): Promise<boolean> {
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

    return false;
  }

  if (!response.ok) {
    console.error('Sendliberty email failed', {
      status: response.status,
    });

    return false;
  }

  return true;
}
