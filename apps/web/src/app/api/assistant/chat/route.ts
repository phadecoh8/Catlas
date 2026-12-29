import {
  z,
} from 'zod';
import {
  apiError,
} from '@/lib/api/errors';
import {
  checkRateLimit,
} from '@/lib/api/rate-limit';
import {
  generateGeminiReply,
} from '@/lib/assistant/gemini';
import {
  findFaqAnswer,
  loadAgentKnowledge,
  loadKnowledgeFile,
} from '@/lib/assistant/knowledge';
import {
  sanitizeMessagesForAssistant,
} from '@/lib/assistant/privacy';
import {
  buildSystemInstruction,
} from '@/lib/assistant/prompts';
import type {
  AssistantReplySource,
} from '@/lib/assistant/types';
import {
  requireStudentApiAccess,
} from '@/lib/student/route';

export const dynamic = 'force-dynamic';

const ASSISTANT_RATE_LIMIT = 20;
const ASSISTANT_RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_HISTORY_MESSAGES = 12;

const chatSchema = z.object({
  agentId: z.enum([
    'customer-service',
    'general',
  ])
    .default('customer-service'),
  messages: z.array(z.object({
    role: z.enum([
      'user',
      'assistant',
    ]),
    content: z.string()
      .trim()
      .min(1)
      .max(2000),
  }))
    .min(1)
    .max(MAX_HISTORY_MESSAGES),
});

function getRequestAddress(request: Request): string {
  return request.headers.get('x-real-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'unknown';
}

function rateLimitResponse(retryAfterSeconds: number): Response {
  return Response.json(
    {
      error: {
        code: 'RATE_LIMITED',
        message:
          'Catline is receiving too many messages. Please wait a moment and try again.',
      },
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(retryAfterSeconds),
        'Cache-Control': 'no-store',
      },
    },
  );
}

function personalDataNotice(): string {
  return [
    'Do not share personal details such as emails, phone numbers, passwords or ID numbers in chat.',
    'They were removed before sending.',
  ].join(' ');
}

export async function POST(request: Request) {
  let rateLimitKey = `ip:${getRequestAddress(request)}`;
  const access = await requireStudentApiAccess();

  if (access.ok) {
    rateLimitKey = `user:${access.userId}`;
  } else if (
    process.env.NODE_ENV !== 'development'
    || access.response.status !== 401
  ) {
    return access.response;
  }

  const rateLimit = checkRateLimit(
    'assistant-chat',
    rateLimitKey,
    ASSISTANT_RATE_LIMIT,
    ASSISTANT_RATE_WINDOW_MS,
  );

  if (rateLimit.limited) {
    return rateLimitResponse(rateLimit.retryAfterSeconds);
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return apiError(
      400,
      'INVALID_INPUT',
      'Send a message so Catline can help.',
    );
  }

  const parsed = chatSchema.safeParse(payload);

  if (!parsed.success) {
    return apiError(
      400,
      'INVALID_INPUT',
      'Send a message up to 2000 characters so Catline can help.',
    );
  }

  const lastMessage = parsed.data.messages[
    parsed.data.messages.length - 1
  ];

  if (!lastMessage || lastMessage.role !== 'user') {
    return apiError(
      400,
      'INVALID_INPUT',
      'Send a message so Catline can help.',
    );
  }

  const sanitized = sanitizeMessagesForAssistant(parsed.data.messages);
  const recentMessages = sanitized.messages.slice(-MAX_HISTORY_MESSAGES);
  const lastSanitizedMessage = recentMessages[
    recentMessages.length - 1
  ];
  const [knowledge, faqMarkdown] = await Promise.all([
    loadAgentKnowledge(parsed.data.agentId),
    loadKnowledgeFile('faq.md'),
  ]);
  const systemInstruction = buildSystemInstruction(
    parsed.data.agentId,
    knowledge,
  );
  const geminiResult = await generateGeminiReply({
    systemInstruction,
    messages: recentMessages,
  });
  let reply: string;
  let source: AssistantReplySource;

  if (geminiResult.ok) {
    reply = geminiResult.text;
    source = 'gemini';
  } else {
    const latestQuery = lastSanitizedMessage?.content ?? lastMessage.content;
    const faqAnswer = findFaqAnswer(faqMarkdown, latestQuery);
    const fallbackLead = 'Catline is answering from the Catlas FAQ right now.';

    if (faqAnswer) {
      reply = `${fallbackLead}\n\n${faqAnswer}`;
    } else if (parsed.data.agentId === 'general') {
      reply = [
        'The General assistant is unavailable right now.',
        'Please try again shortly.',
        'For Catlas questions, switch to Customer service or use Report a problem or Feedback.',
      ].join(' ');
    } else {
      reply = [
        fallbackLead,
        'I could not find a matching answer. Please try rephrasing your question.',
        'For a place, map or app issue use Report a problem, or use Feedback to reach your school.',
      ].join(' ');
    }

    source = 'faq';
  }

  if (sanitized.removedPersonalData) {
    reply = `${personalDataNotice()}\n\n${reply}`;
  }

  return Response.json(
    {
      reply,
      source,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
