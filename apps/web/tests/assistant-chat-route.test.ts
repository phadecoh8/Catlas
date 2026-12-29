// @vitest-environment node
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const mocks = vi.hoisted(() => {
  return {
    getSession: vi.fn(),
  };
});

vi.mock('@/lib/auth/session', () => {
  return {
    getSession: mocks.getSession,
  };
});

import {
  POST,
} from '@/app/api/assistant/chat/route';

const schoolId = '11111111-1111-4111-8111-111111111111';
const fetchMock = vi.fn();
let userCounter = 0;

type FetchCall = [
  string,
  RequestInit | undefined,
];

type ChatResponseBody = {
  reply: string;
  source: string;
};

type ErrorResponseBody = {
  error: {
    code: string;
    message: string;
  };
};

function nextUserId(): string {
  userCounter += 1;
  return `assistant-student-${userCounter}`;
}

function sessionFor(userId: string) {
  return {
    user: {
      id: userId,
      email: 'student@example.com',
      role: 'student',
      schoolId,
      facultyId: null,
      departmentId: null,
      level: 300,
      mustChangePassword: false,
      provider: 'supabase',
      enrollmentStatus: 'accepted',
    },
    redirectTo: '/home',
  };
}

function post(
  body: unknown,
  address = '127.0.0.1',
): Request {
  return new Request('http://localhost/api/assistant/chat', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-real-ip': address,
    },
    body: JSON.stringify(body),
  });
}

function chatBody(
  content = 'How do I create a student account?',
  agentId = 'customer-service',
) {
  return {
    agentId,
    messages: [
      {
        role: 'user',
        content,
      },
    ],
  };
}

async function readReply(response: Response): Promise<ChatResponseBody> {
  return await response.json() as ChatResponseBody;
}

async function readError(response: Response): Promise<ErrorResponseBody> {
  return await response.json() as ErrorResponseBody;
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(sessionFor(nextUserId()));
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('GEMINI_API_KEY', '');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('assistant chat route', () => {
  it('requires a signed-in student session', async () => {
    mocks.getSession.mockResolvedValue(null);

    const response = await POST(post(chatBody()));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects accounts that are not students', async () => {
    const session = sessionFor(nextUserId());

    session.user.role = 'school';
    mocks.getSession.mockResolvedValue(session);

    const response = await POST(post(chatBody()));

    expect(response.status).toBe(403);
  });

  it('falls back to the FAQ when Gemini is not configured', async () => {
    const response = await POST(post(chatBody()));
    const body = await readReply(response);

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body.source).toBe('faq');
    expect(body.reply).toContain(
      'Catline is answering from the Catlas FAQ right now.',
    );
    expect(body.reply).toContain('Open the sign-up page');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('gives guidance when no FAQ entry matches', async () => {
    const response = await POST(post(chatBody(
      'zxqvbn plugh nonsense words',
    )));
    const body = await readReply(response);

    expect(response.status).toBe(200);
    expect(body.source).toBe('faq');
    expect(body.reply).toContain('try rephrasing');
    expect(body.reply).toContain('Report a problem');
    expect(body.reply).toContain('Feedback');
  });

  it('sends sanitized text and the knowledge base to Gemini', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini-key');
    fetchMock.mockResolvedValue(Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: 'Use the Search page to find any campus building.',
              },
            ],
          },
        },
      ],
    }));

    const response = await POST(post(chatBody([
      'My email is ada@example.com and my JAMB is 12345678AB.',
      'How do I search for a building?',
    ].join(' '))));
    const body = await readReply(response);

    expect(response.status).toBe(200);
    expect(body.source).toBe('gemini');
    expect(body.reply).toContain('They were removed before sending.');
    expect(body.reply).toContain(
      'Use the Search page to find any campus building.',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const call = fetchMock.mock.calls[0] as FetchCall;
    const url = call[0];
    const init = call[1];
    const requestBody = JSON.parse(String(init?.body)) as {
      systemInstruction: {
        parts: Array<{
          text: string;
        }>;
      };
      contents: Array<{
        role: string;
        parts: Array<{
          text: string;
        }>;
      }>;
    };
    const systemText =
      requestBody.systemInstruction.parts[0]?.text ?? '';
    const sentText = requestBody.contents[0]?.parts[0]?.text ?? '';
    const serialized = JSON.stringify(requestBody);

    expect(url).toContain('/v1beta/models/gemini-2.5-flash:generateContent');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({
      'x-goog-api-key': 'test-gemini-key',
    });
    expect(systemText).toContain('Answer only from the Catlas knowledge base');
    expect(systemText).toContain('Customer service agent');
    expect(systemText).toContain('About Catlas');
    expect(systemText).toContain('How to use Catlas');
    expect(systemText).toContain('Customer service FAQ');
    expect(sentText).toContain('[removed personal detail]');
    expect(sentText).not.toContain('ada@example.com');
    expect(sentText).not.toContain('12345678AB');
    expect(serialized).not.toContain('ada@example.com');
    expect(serialized).not.toContain('12345678AB');
  });

  it('lets the general assistant answer questions outside Catlas', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini-key');
    fetchMock.mockResolvedValue(Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: 'Abuja is the capital of Nigeria.',
              },
            ],
          },
        },
      ],
    }));

    const response = await POST(post(chatBody(
      'What is the capital of Nigeria?',
      'general',
    )));
    const body = await readReply(response);

    expect(response.status).toBe(200);
    expect(body.reply).toBe('Abuja is the capital of Nigeria.');

    const call = fetchMock.mock.calls[0] as FetchCall;
    const requestBody = JSON.parse(String(call[1]?.body)) as {
      systemInstruction: {
        parts: Array<{
          text: string;
        }>;
      };
    };
    const systemText =
      requestBody.systemInstruction.parts[0]?.text ?? '';

    expect(systemText).toContain('General assistant agent');
    expect(systemText).toContain('Answer any question on any topic');
    expect(systemText).not.toContain('<catlas_knowledge>');
    expect(systemText).not.toContain('# About Catlas');
    expect(systemText).not.toContain('# Customer service FAQ');
  });

  it('tells the general assistant user when Gemini is unavailable', async () => {
    const response = await POST(post(chatBody(
      'zxqvbn plugh nonsense words',
      'general',
    )));
    const body = await readReply(response);

    expect(response.status).toBe(200);
    expect(body.source).toBe('faq');
    expect(body.reply).toContain('General assistant is unavailable');
  });

  it('falls back to the FAQ when Gemini is rate limited', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini-key');
    fetchMock.mockResolvedValue(Response.json(
      {
        error: {
          status: 'RESOURCE_EXHAUSTED',
        },
      },
      {
        status: 429,
      },
    ));

    const response = await POST(post(chatBody()));
    const body = await readReply(response);

    expect(response.status).toBe(200);
    expect(body.source).toBe('faq');
    expect(body.reply).toContain(
      'Catline is answering from the Catlas FAQ right now.',
    );
    expect(body.reply).toContain('Open the sign-up page');
  });

  it('falls back to the FAQ when Gemini is unavailable', async () => {
    const errorSpy = vi.spyOn(console, 'error')
      .mockImplementation(() => {
        // Keep test output quiet.
      });

    vi.stubEnv('GEMINI_API_KEY', 'test-gemini-key');
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const response = await POST(post(chatBody()));
    const body = await readReply(response);

    expect(response.status).toBe(200);
    expect(body.source).toBe('faq');
    expect(body.reply).toContain(
      'Catline is answering from the Catlas FAQ right now.',
    );
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('falls back to the FAQ on an empty Gemini reply', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini-key');
    fetchMock.mockResolvedValue(Response.json({
      candidates: [
        {
          content: {
            parts: [],
          },
        },
      ],
    }));

    const response = await POST(post(chatBody()));
    const body = await readReply(response);

    expect(response.status).toBe(200);
    expect(body.source).toBe('faq');
    expect(body.reply).toContain(
      'Catline is answering from the Catlas FAQ right now.',
    );
  });

  it.each([
    [
      'missing messages',
      {
        agentId: 'customer-service',
      },
    ],
    [
      'assistant as the last message',
      {
        agentId: 'customer-service',
        messages: [
          {
            role: 'assistant',
            content: 'Hello',
          },
        ],
      },
    ],
    [
      'content that is too long',
      {
        agentId: 'customer-service',
        messages: [
          {
            role: 'user',
            content: 'a'.repeat(2001),
          },
        ],
      },
    ],
    [
      'too many messages',
      {
        agentId: 'customer-service',
        messages: Array.from({
          length: 13,
        }, () => {
          return {
            role: 'user',
            content: 'Hello',
          };
        }),
      },
    ],
    [
      'an unknown agent',
      {
        agentId: 'other',
        messages: [
          {
            role: 'user',
            content: 'Hello',
          },
        ],
      },
    ],
  ])('rejects invalid input: %s', async (_label, body) => {
    const response = await POST(post(body));
    const errorBody = await readError(response);

    expect(response.status).toBe(400);
    expect(errorBody.error.code).toBe('INVALID_INPUT');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rate limits after 20 requests for the same user', async () => {
    const limitedUser = 'rate-limited-student';

    mocks.getSession.mockResolvedValue(sessionFor(limitedUser));

    for (let index = 0; index < 20; index += 1) {
      const allowed = await POST(post(chatBody()));

      expect(allowed.status).toBe(200);
    }

    const blocked = await POST(post(chatBody()));
    const errorBody = await readError(blocked);
    const retryAfter = Number(blocked.headers.get('Retry-After'));

    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Cache-Control')).toBe('no-store');
    expect(retryAfter).toBeGreaterThan(0);
    expect(errorBody.error.code).toBe('RATE_LIMITED');
  });

  it('allows a local development preview without a session', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    mocks.getSession.mockResolvedValue(null);

    const response = await POST(post(
      chatBody(),
      '198.51.100.10',
    ));
    const body = await readReply(response);

    expect(response.status).toBe(200);
    expect(body.source).toBe('faq');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
