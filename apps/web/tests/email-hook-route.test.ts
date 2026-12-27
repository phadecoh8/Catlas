// @vitest-environment node
import {
  createHmac,
} from 'node:crypto';
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  POST,
} from '@/app/api/auth/email-hook/route';

const fetchMock = vi.fn();
const secretBytes = Buffer.from('catlas-test-hook-secret');
const hookSecret = `v1,whsec_${secretBytes.toString('base64')}`;

function signPayload(
  payload: string,
  options: {
    id?: string;
    timestamp?: number;
    secret?: string;
  } = {
  },
) {
  const id = options.id ?? 'msg_123';
  const timestamp = options.timestamp ?? Math.floor(Date.now() / 1000);
  const key = Buffer.from(
    (options.secret ?? hookSecret).replace('v1,whsec_', ''),
    'base64',
  );
  const signature = createHmac('sha256', key)
    .update(`${id}.${timestamp}.${payload}`)
    .digest('base64');

  return {
    'content-type': 'application/json',
    'webhook-id': id,
    'webhook-timestamp': String(timestamp),
    'webhook-signature': `v1,${signature}`,
  };
}

function buildEvent(
  overrides: {
    email?: string;
    token?: string;
    tokenHash?: string;
    action?: string;
  } = {
  },
) {
  return JSON.stringify({
    user: {
      email: overrides.email ?? 'student@example.com',
    },
    email_data: {
      token: overrides.token ?? '123456',
      ...(overrides.tokenHash
        ? {
          token_hash: overrides.tokenHash,
        }
        : {
        }),
      email_action_type: overrides.action ?? 'signup',
    },
  });
}

function postHook(
  payload: string,
  headers?: Record<string, string>,
) {
  return new Request('https://mycatlas.vercel.app/api/auth/email-hook', {
    method: 'POST',
    headers: headers ?? signPayload(payload),
    body: payload,
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response('OK', {
    status: 200,
  }));
  vi.stubGlobal('fetch', fetchMock);
  process.env.SL_API_KEY = 'sl_live_test_key';
  process.env.SL_FROM_EMAIL = 'Catlas <test@gmail.com>';
  process.env.SEND_EMAIL_HOOK_SECRET = hookSecret;
  process.env.SITE_URL = 'https://mycatlas.vercel.app';
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('auth email hook route', () => {
  it('sends the signup code and one-click link through Sendliberty', async () => {
    const payload = buildEvent({
      email: 'ada+test@example.com',
      token: '654321',
    });
    const response = await POST(postHook(payload));

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, options] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    const body = JSON.parse(String(options.body)) as {
      from: string;
      to: string;
      subject: string;
      html: string;
      text: string;
    };

    expect(url).toBe('https://sendliberty.com/api/send');
    expect(options.method).toBe('POST');
    expect(body.from).toBe('Catlas <test@gmail.com>');
    expect(body.to).toBe('ada+test@example.com');
    expect(body.subject).toBe('Your Catlas verification code');
    expect(body.html).toContain('654321');
    expect(body.text).toContain('654321');
  });

  it(
    'sends an eight-digit signup code and one-click link through Sendliberty',
    async () => {
      const payload = buildEvent({
        email: 'ada+test@example.com',
        token: '65432178',
      });
      const response = await POST(postHook(payload));

      expect(response.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const [, options] = fetchMock.mock.calls[0] as [
        string,
        RequestInit,
      ];
      const body = JSON.parse(String(options.body)) as {
        text: string;
      };

      expect(body.text).toContain('65432178');
    },
  );

  it('rejects a request with an invalid signature', async () => {
    const payload = buildEvent();
    const response = await POST(postHook(payload, {
      'content-type': 'application/json',
      'webhook-id': 'msg_123',
      'webhook-timestamp': String(Math.floor(Date.now() / 1000)),
      'webhook-signature': 'v1,not-a-valid-signature',
    }));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a request with a missing signature', async () => {
    const payload = buildEvent();
    const response = await POST(postHook(payload, {
      'content-type': 'application/json',
    }));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a request with a stale timestamp', async () => {
    const payload = buildEvent();
    const response = await POST(postHook(payload, signPayload(payload, {
      timestamp: Math.floor(Date.now() / 1000) - 600,
    })));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a configuration error when Sendliberty is not set', async () => {
    delete process.env.SL_API_KEY;
    const response = await POST(postHook(buildEvent()));

    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends a password reset link through Sendliberty', async () => {
    const payload = buildEvent({
      email: 'ada+test@example.com',
      token: '778899',
      action: 'recovery',
    });
    const response = await POST(postHook(payload));

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [, options] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    const body = JSON.parse(String(options.body)) as {
      subject: string;
      html: string;
      text: string;
    };

    expect(body.subject).toBe('Your Catlas password reset code');
    expect(body.html).toContain('778899');
    expect(body.text).toContain('778899');
  });

  it('includes the Supabase token hash in email links', async () => {
    const payload = buildEvent({
      email: 'ada+test@example.com',
      token: '445566',
      tokenHash: 'pkce_abc123',
      action: 'recovery',
    });
    const response = await POST(postHook(payload));

    expect(response.status).toBe(200);

    const [, options] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    const body = JSON.parse(String(options.body)) as {
      html: string;
    };

    expect(body.html).toContain('/reset-password');
    expect(body.html).toContain('code=445566');
    expect(body.html).toContain('token_hash=pkce_abc123');
  });

  it('logs a redacted Sendliberty error detail without the email address', async () => {
    const consoleError = vi.spyOn(console, 'error')
      .mockImplementation(() => {
      });

    fetchMock.mockResolvedValue(new Response('Missing API key', {
      status: 403,
    }));

    const response = await POST(postHook(buildEvent({
      email: 'student@example.com',
    })));

    expect(response.status).toBe(502);
    expect(consoleError).toHaveBeenCalledWith(
      'Sendliberty auth email failed',
      {
        status: 403,
        action: 'signup',
        reason: 'send_failed',
      },
    );
    consoleError.mockRestore();
  });

  it('rejects unsupported email actions for now', async () => {
    const response = await POST(postHook(buildEvent({
      action: 'magiclink',
    })));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails when Sendliberty rejects the email', async () => {
    fetchMock.mockResolvedValue(new Response('Rejected', {
      status: 422,
    }));
    const response = await POST(postHook(buildEvent()));

    expect(response.status).toBe(502);
  });
});
