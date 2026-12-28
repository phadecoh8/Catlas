import {
  NextResponse,
} from 'next/server';
import {
  buildResetLink,
  buildVerifyLink,
  parseEmailHookPayload,
  verifyHookSignature,
} from '@/lib/auth/email-hook';
import {
  getSendLibertyConfig,
  sendSendLibertyEmail,
  type SendLibertyResult,
} from '@/lib/email/send-liberty';

export const dynamic = 'force-dynamic';

function hookError(
  status: number,
  code: string,
  message: string,
  headers?: Record<string, string>,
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
      headers,
    },
  );
}

function buildAuthEmailHtml(
  action: 'signup' | 'recovery',
  code: string,
  verifyLink: string,
): string {
  const actionWord = action === 'recovery'
    ? 'password reset code'
    : 'verification code';

  return `
<!DOCTYPE html>
<html>
  <body style="font-family: sans-serif; line-height: 1.6; color: #111;">
    <p>Your Catlas ${actionWord} is <strong>${code}</strong>.</p>
    <p>Or use this one-click link:</p>
    <p><a href="${verifyLink}">${verifyLink}</a></p>
    <p>If you did not request this, you can ignore this email.</p>
  </body>
</html>
`.trim();
}

export async function POST(request: Request) {
  const config = getSendLibertyConfig();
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

  const action = emailData.email_action_type;

  if (action !== 'signup' && action !== 'recovery') {
    return hookError(
      400,
      'UNSUPPORTED_ACTION',
      'This email type is not supported yet.',
    );
  }

  const siteUrl = process.env.SITE_URL?.trim()
    || new URL(request.url).origin;
  const actionLink = action === 'recovery'
    ? buildResetLink(
      siteUrl,
      user.email,
      emailData.token,
      emailData.token_hash,
    )
    : buildVerifyLink(
      siteUrl,
      user.email,
      emailData.token,
      emailData.token_hash,
    );
  const sendFailureMessage = action === 'recovery'
    ? 'The password reset email could not be sent.'
    : 'The verification email could not be sent.';

  const html = buildAuthEmailHtml(action, emailData.token, actionLink);
  const subject = action === 'recovery'
    ? 'Your Catlas password reset code'
    : 'Your Catlas verification code';

  let result: SendLibertyResult;

  try {
    result = await sendSendLibertyEmail(config, {
      to: user.email,
      subject,
      html,
      text: `Your Catlas ${action === 'recovery' ? 'password reset' : 'verification'} code is ${emailData.token}. Use this link: ${actionLink}`,
    });
  } catch {
    console.error('Sendliberty auth email failed', {
      action,
      reason: 'network_error',
    });

    return hookError(
      502,
      'EMAIL_SEND_FAILED',
      sendFailureMessage,
    );
  }

  if (!result.ok) {
    const headers = result.retryAfter
      ? {
        'Retry-After': String(result.retryAfter),
      }
      : undefined;

    console.error('Sendliberty auth email failed', {
      action,
      status: result.status,
      error: result.error,
    });

    return hookError(
      result.status ?? 502,
      'EMAIL_SEND_FAILED',
      sendFailureMessage,
      headers,
    );
  }

  return NextResponse.json({
  });
}
