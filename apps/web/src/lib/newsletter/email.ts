import {
  sendSendLibertyEmail,
} from '@/lib/email/send-liberty';

export type NewsletterEmailConfig = {
  apiKey: string;
  fromEmail: string;
};

export type NewsletterEmailPayload = {
  toEmail: string;
  title: string;
  subject: string;
  previewText: string;
  body: string;
  actionLink: string;
  actionLabel: string;
  footerText: string;
  coverImageUrl?: string | null;
};

export function getNewsletterEmailConfig(): NewsletterEmailConfig | null {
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

export function buildSiteUrl(request: Request): string {
  const configured = process.env.SITE_URL?.trim();

  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  return new URL(request.url).origin.replace(/\/+$/, '');
}

export function buildNewsletterConfirmLink(
  siteUrl: string,
  token: string,
): string {
  return `${siteUrl}/api/newsletter/confirm?token=` +
    encodeURIComponent(token);
}

export function buildNewsletterUnsubscribeLink(
  siteUrl: string,
  token: string,
): string {
  return `${siteUrl}/api/newsletter/unsubscribe?token=` +
    encodeURIComponent(token);
}

function buildNewsletterHtml(
  payload: NewsletterEmailPayload,
): string {
  const coverImage = payload.coverImageUrl
    ? `<img src="${payload.coverImageUrl}" alt="Cover" style="width:100%; max-width:600px; height:auto; margin-bottom:16px; border-radius:8px;" />`
    : '';

  return `
<!DOCTYPE html>
<html>
  <body style="font-family: sans-serif; line-height: 1.6; color: #111; max-width:600px; margin:0 auto; padding:16px;">
    ${coverImage}
    <h1 style="font-size:20px; margin-bottom:12px;">${payload.title}</h1>
    <p>${payload.body}</p>
    <p>
      <a href="${payload.actionLink}" style="background:#111; color:#fff; padding:10px 16px; text-decoration:none; border-radius:4px; display:inline-block;">
        ${payload.actionLabel}
      </a>
    </p>
    <p style="font-size:12px; color:#666; margin-top:24px;">${payload.footerText}</p>
  </body>
</html>
`.trim();
}

export async function sendNewsletterEmail(
  config: NewsletterEmailConfig,
  payload: NewsletterEmailPayload,
): Promise<boolean> {
  const html = buildNewsletterHtml(payload);

  const text = [
    payload.title,
    payload.body,
    payload.actionLink,
    payload.footerText,
  ].join('\n');

  const result = await sendSendLibertyEmail(config, {
    to: payload.toEmail,
    subject: payload.subject,
    html,
    text,
  });

  return result.ok;
}
