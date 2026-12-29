// @vitest-environment node
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  askCatline,
} from '@/lib/assistant/client';

const fetchMock = vi.fn();

type FetchCall = [
  string,
  RequestInit | undefined,
];

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Catline client', () => {
  it('sends only the agent and messages to the assistant route', async () => {
    fetchMock.mockResolvedValue(Response.json({
      reply: 'Catline reply',
      source: 'gemini',
    }));

    const result = await askCatline({
      agentId: 'customer-service',
      messages: [
        {
          role: 'user',
          content: 'Help',
        },
      ],
    });

    expect(result).toEqual({
      ok: true,
      reply: 'Catline reply',
      source: 'gemini',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const call = fetchMock.mock.calls[0] as FetchCall;
    const body = JSON.parse(String(call[1]?.body)) as unknown;

    expect(call[0]).toBe('/api/assistant/chat');
    expect(call[1]?.method).toBe('POST');
    expect(call[1]?.cache).toBe('no-store');
    expect(call[1]?.signal).toBeInstanceOf(AbortSignal);
    expect(body).toEqual({
      agentId: 'customer-service',
      messages: [
        {
          role: 'user',
          content: 'Help',
        },
      ],
    });
  });

  it('returns the server error and retry delay', async () => {
    fetchMock.mockResolvedValue(Response.json(
      {
        error: {
          code: 'RATE_LIMITED',
          message: 'Wait a moment.',
        },
      },
      {
        status: 429,
        headers: {
          'Retry-After': '30',
        },
      },
    ));

    const result = await askCatline({
      agentId: 'customer-service',
      messages: [
        {
          role: 'user',
          content: 'Hello',
        },
      ],
    });

    expect(result).toEqual({
      ok: false,
      code: 'RATE_LIMITED',
      message: 'Wait a moment.',
      retryAfterSeconds: 30,
    });
  });

  it('handles a network failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const result = await askCatline({
      agentId: 'customer-service',
      messages: [
        {
          role: 'user',
          content: 'Hello',
        },
      ],
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe('ASSISTANT_UNAVAILABLE');
      expect(result.message).toContain('unavailable');
    }
  });

  it('rejects an empty reply', async () => {
    fetchMock.mockResolvedValue(Response.json({
      reply: '   ',
      source: 'gemini',
    }));

    const result = await askCatline({
      agentId: 'customer-service',
      messages: [
        {
          role: 'user',
          content: 'Hello',
        },
      ],
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.code).toBe('ASSISTANT_INVALID_RESPONSE');
    }
  });
});
