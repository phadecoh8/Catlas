const buckets = new Map<
  string,
  Map<
    string,
    {
      count: number;
      expiresAt: number;
    }
  >
>();

export type RateLimitResult = {
  limited: boolean;
  retryAfterSeconds: number;
};

export function checkRateLimit(
  bucket: string,
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  let entries = buckets.get(bucket);

  if (!entries) {
    entries = new Map();
    buckets.set(bucket, entries);
  }

  for (const [storedKey, record] of entries) {
    if (record.expiresAt <= now) {
      entries.delete(storedKey);
    }
  }

  const current = entries.get(key);

  if (!current) {
    entries.set(key, {
      count: 1,
      expiresAt: now + windowMs,
    });

    return {
      limited: false,
      retryAfterSeconds: 0,
    };
  }

  if (current.count >= limit) {
    return {
      limited: true,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((current.expiresAt - now) / 1000),
      ),
    };
  }

  current.count += 1;

  return {
    limited: false,
    retryAfterSeconds: 0,
  };
}

function getRequestAddress(request: Request): string {
  return request.headers.get('x-real-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'unknown';
}

export function checkGuestRateLimit(
  request: Request,
): RateLimitResult {
  return checkRateLimit(
    'guest-places',
    getRequestAddress(request),
    60,
    10 * 60 * 1000,
  );
}

