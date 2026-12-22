import {
  NextResponse,
} from 'next/server';
import {
  buildVerifyLink,
  parseEmailHookPayload,
  verifyHookSignature,
} from '@/lib/auth/email-hook';

export const dynamic = 'force-dynamic';

const EMAILJS_ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';

type EmailJsConfig = {
  serviceId: string;
  templateId: string;
  publicKey: string;
  privateKey: string;
};

function getEmailJsConfig(): EmailJsConfig | null {
  const serviceId = process.env.EMAILJS_SERVICE_ID?.trim();
  const templateId = process.env.EMAILJS_TEMPLATE_ID?.trim();
  const publicKey = process.env.EMAILJS_PUBLIC_KEY?.trim();
  const privateKey = process.env.EMAILJS_PRIVATE_KEY?.trim();

  if (!serviceId || !templateId || !publicKey || !privateKey) {
    return null;
  }

  return {
    serviceId,
    templateId,
    publicKey,
    privateKey,
  };
}

function hookError(
  status: number,
  code: string,
  message: string,
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
      },
    },
    {
      status,
    },
  );
}

export async function POST(request: Request) {
  const config = getEmailJsConfig();
  const hookSecret = process.env.SEND_EMAIL_HOOK_SECRET?.trim();

  if (!config || !hookSecret) {
    return hookError(
      503,
      'EMAIL_NOT_CONFIGURED',
      'Email delivery is not configured.',
    );
  }

  const rawBody = await request.text();
  const hasValidSignature = verifyHookSignature({
    payload: rawBody,
    headers: {
      id: request.headers.get('webhook-id'),
      timestamp: request.headers.get('webhook-timestamp'),
      signature: request.headers.get('webhook-signature'),
    },
    secret: hookSecret,
  });

  if (!hasValidSignature) {
    return hookError(
      401,
      'INVALID_SIGNATURE',
      'The email hook signature is invalid.',
    );
  }

  const payload = parseEmailHookPayload(rawBody);

  if (!payload) {
    return hookError(
      400,
      'INVALID_PAYLOAD',
      'The email hook payload is invalid.',
    );
  }

  const {
    user,
    email_data: emailData,
  } = payload;

  if (emailData.email_action_type !== 'signup') {
    return hookError(
      400,
      'UNSUPPORTED_ACTION',
      'This email type is not supported yet.',
    );
  }

  const siteUrl = process.env.SITE_URL?.trim()
    || new URL(request.url).origin;
  const verifyLink = buildVerifyLink(
    siteUrl,
    user.email,
    emailData.token,
  );

  let emailResponse: Response;

  try {
    emailResponse = await fetch(EMAILJS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        service_id: config.serviceId,
        template_id: config.templateId,
        user_id: config.publicKey,
        accessToken: config.privateKey,
        template_params: {
          to_email: user.email,
          code: emailData.token,
          verify_link: verifyLink,
        },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    return hookError(
      502,
      'EMAIL_SEND_FAILED',
      'The verification email could not be sent.',
    );
  }

  if (!emailResponse.ok) {
    console.error('EmailJS verification email failed', {
      status: emailResponse.status,
    });

    return hookError(
      502,
      'EMAIL_SEND_FAILED',
      'The verification email could not be sent.',
    );
  }

  return NextResponse.json({
  });
}
