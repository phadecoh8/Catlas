const EMAILJS_ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';

export type NewsletterEmailConfig = {
  serviceId: string;
  templateId: string;
  publicKey: string;
  privateKey: string;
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
  const serviceId = process.env.EMAILJS_SERVICE_ID?.trim();
  const templateId = process.env.EMAILJS_NEWSLETTER_TEMPLATE_ID?.trim();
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

export async function sendNewsletterEmail(
  config: NewsletterEmailConfig,
  payload: NewsletterEmailPayload,
): Promise<boolean> {
  let response: Response;

  try {
    response = await fetch(EMAILJS_ENDPOINT, {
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
          to_email: payload.toEmail,
          email_title: payload.title,
          email_subject: payload.subject,
          email_preview: payload.previewText,
          email_body: payload.body,
          action_link: payload.actionLink,
          action_label: payload.actionLabel,
          footer_text: payload.footerText,
          cover_image_url: payload.coverImageUrl ?? '',
        },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    console.error('EmailJS newsletter email failed', {
      reason: 'network_error',
    });

    return false;
  }

  if (!response.ok) {
    console.error('EmailJS newsletter email failed', {
      status: response.status,
    });

    return false;
  }

  return true;
}
