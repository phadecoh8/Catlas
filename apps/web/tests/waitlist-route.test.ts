// @vitest-environment node
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  POST,
} from '@/app/api/waitlist/route';

const fetchMock = vi.fn();

function buildBody(
  overrides: Record<string, unknown> = {
  },
) {
  return {
    name: 'Ada Obi',
    school: 'Federal University of Oye',
    faculty: 'Engineering',
    department: 'Mechatronics',
    level: '300',
    email: 'Ada@Example.com',
    consent: true,
    website: '',
    startedAt: Date.now() - 5000,
    ...overrides,
  };
}

function post(
  body: unknown,
  address: string,
) {
  return new Request('http://localhost/api/waitlist', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-real-ip': address,
    },
    body: JSON.stringify(body),
  });
}

async function messageOf(response: Response): Promise<string> {
  const body = (await response.json()) as {
    message: string;
  };

  return body.message;
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response(null, {
    status: 201,
  }));
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.test';
  process.env.SUPABASE_SECRET_KEY = 'test-secret-key';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe('waitlist route', () => {
  it('refuses a submission without consent', async () => {
    const response = await POST(
      post(
        buildBody({
          consent: false,
        }),
        '198.51.100.1',
      ),
    );

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a form completed in under three seconds', async () => {
    const response = await POST(
      post(
        buildBody({
          startedAt: Date.now(),
        }),
        '198.51.100.2',
      ),
    );

    expect(response.status).toBe(400);
    await expect(messageOf(response)).resolves.toContain(
      'take a moment',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers the honeypot without storing anything', async () => {
    const response = await POST(
      post(
        buildBody({
          website: 'https://spam.example',
        }),
        '198.51.100.3',
      ),
    );

    expect(response.status).toBe(200);
    await expect(messageOf(response)).resolves.toBe(
      'You are on the list.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports that the waitlist is not configured yet', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SECRET_KEY;

    const response = await POST(
      post(buildBody(), '198.51.100.4'),
    );

    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stores a lowercased email with the secret key', async () => {
    const response = await POST(
      post(buildBody(), '198.51.100.5'),
    );

    expect(response.status).toBe(200);

    const [url, options] = fetchMock.mock.calls[0] as [
      string,
      {
        body: string;
        headers: Record<string, string>;
      },
    ];
    const stored = JSON.parse(options.body) as Record<string, unknown>;

    expect(url).toBe(
      'https://catlas.test/rest/v1/waitlist_signups',
    );
    expect(options.headers.apikey).toBe('test-secret-key');
    expect(stored.email).toBe('ada@example.com');
    expect(stored.name).toBe('Ada Obi');
    expect(typeof stored.consented_at).toBe('string');
  });

  it('reports a duplicate email', async () => {
    fetchMock.mockResolvedValue(new Response(
      JSON.stringify({
        code: '23505',
      }),
      {
        status: 409,
      },
    ));

    const response = await POST(
      post(buildBody(), '198.51.100.6'),
    );

    expect(response.status).toBe(409);
    await expect(messageOf(response)).resolves.toContain(
      'already on the waitlist',
    );
  });

  it('reports a database failure without leaking details', async () => {
    fetchMock.mockResolvedValue(new Response(null, {
      status: 500,
    }));

    const response = await POST(
      post(buildBody(), '198.51.100.7'),
    );

    expect(response.status).toBe(500);
    await expect(messageOf(response)).resolves.toBe(
      'We could not submit your request. Please try again.',
    );
  });

  it('rate limits the sixth request from one address', async () => {
    const address = '198.51.100.8';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const allowed = await POST(
        post(buildBody(), address),
      );

      expect(allowed.status).toBe(200);
    }

    const limited = await POST(
      post(buildBody(), address),
    );

    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBe('3600');
  });
});
