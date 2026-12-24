import {
  createHmac,
  timingSafeEqual,
} from 'node:crypto';
import {
  z,
} from 'zod';

const TIMESTAMP_TOLERANCE_SECONDS = 300;

const hookPayloadSchema = z.object({
  user: z.object({
    email: z.string()
      .trim()
      .email()
      .max(254),
  }),
  email_data: z.object({
    token: z.string()
      .regex(/^[0-9]{6,10}$/),
    token_hash: z.string()
      .trim()
      .min(1)
      .max(512)
      .optional(),
    email_action_type: z.string()
      .trim()
      .min(1)
      .max(64),
  }),
});

export type SendEmailHookPayload = z.infer<typeof hookPayloadSchema>;

export type HookSignatureHeaders = {
  id: string | null;
  timestamp: string | null;
  signature: string | null;
};

function decodeHookSecret(secret: string): Buffer | null {
  const trimmed = secret.trim();
  const marker = 'whsec_';
  const markerIndex = trimmed.indexOf(marker);
  const encoded = markerIndex >= 0
    ? trimmed.slice(markerIndex + marker.length)
    : trimmed;

  if (!encoded) {
    return null;
  }

  const decoded = Buffer.from(encoded, 'base64');

  return decoded.length > 0 ? decoded : null;
}

export function verifyHookSignature({
  payload,
  headers,
  secret,
  nowSeconds = Math.floor(Date.now() / 1000),
}: {
  payload: string;
  headers: HookSignatureHeaders;
  secret: string;
  nowSeconds?: number;
}): boolean {
  if (!headers.id || !headers.timestamp || !headers.signature) {
    return false;
  }

  const timestamp = Number(headers.timestamp);

  if (!Number.isInteger(timestamp)) {
    return false;
  }

  if (Math.abs(nowSeconds - timestamp) > TIMESTAMP_TOLERANCE_SECONDS) {
    return false;
  }

  const key = decodeHookSecret(secret);

  if (!key) {
    return false;
  }

  const signedContent = [
    headers.id,
    headers.timestamp,
    payload,
  ].join('.');
  const expected = Buffer.from(
    createHmac('sha256', key)
      .update(signedContent)
      .digest('base64'),
  );

  const signatures = headers.signature
    .trim()
    .split(/\s+/)
    .flatMap((part) => {
      const [version, signature] = part.split(',');

      if (version !== 'v1' || !signature) {
        return [];
      }

      return [signature];
    });

  return signatures.some((signature) => {
    const candidate = Buffer.from(signature);

    if (candidate.length !== expected.length) {
      return false;
    }

    return timingSafeEqual(candidate, expected);
  });
}

export function parseEmailHookPayload(
  rawBody: string,
): SendEmailHookPayload | null {
  let parsedBody: unknown;

  try {
    parsedBody = JSON.parse(rawBody) as unknown;
  } catch {
    return null;
  }

  const parsed = hookPayloadSchema.safeParse(parsedBody);

  return parsed.success ? parsed.data : null;
}

function buildActionLink(
  siteUrl: string,
  path: '/verify-email' | '/reset-password',
  email: string,
  code: string,
  tokenHash?: string,
): string {
  const baseUrl = siteUrl.trim().replace(/\/+$/, '');
  const params: Record<string, string> = {
    email: email.trim(),
    code,
  };
  const trimmedTokenHash = tokenHash?.trim();

  if (trimmedTokenHash) {
    params.token_hash = trimmedTokenHash;
  }

  const query = new URLSearchParams(params).toString();

  return `${baseUrl}${path}?${query}`;
}

export function buildVerifyLink(
  siteUrl: string,
  email: string,
  code: string,
  tokenHash?: string,
): string {
  return buildActionLink(
    siteUrl,
    '/verify-email',
    email,
    code,
    tokenHash,
  );
}

export function buildResetLink(
  siteUrl: string,
  email: string,
  code: string,
  tokenHash?: string,
): string {
  return buildActionLink(
    siteUrl,
    '/reset-password',
    email,
    code,
    tokenHash,
  );
}
