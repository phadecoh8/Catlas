import type {
  AssistantAgentId,
  AssistantChatMessage,
  AssistantChatResult,
  AssistantReplySource,
} from './types';

const REQUEST_TIMEOUT_MS = 25_000;

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  return value as UnknownRecord;
}

function readErrorMessage(payload: unknown): string | null {
  const root = asRecord(payload);
  const error = asRecord(root?.error);
  const message = error?.message;

  if (typeof message !== 'string' || message.trim().length === 0) {
    return null;
  }

  return message;
}

function readErrorCode(payload: unknown): string {
  const root = asRecord(payload);
  const error = asRecord(root?.error);
  const code = error?.code;

  return typeof code === 'string' && code.trim().length > 0
    ? code
    : 'ASSISTANT_UNAVAILABLE';
}

function readReplySource(value: unknown): AssistantReplySource {
  return value === 'gemini'
    ? 'gemini'
    : 'faq';
}

export async function askCatline(input: {
  agentId: AssistantAgentId;
  messages: AssistantChatMessage[];
}): Promise<AssistantChatResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  let response: Response;
  let payload: unknown = null;

  try {
    response = await fetch('/api/assistant/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
      cache: 'no-store',
      signal: controller.signal,
    });

    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  } catch {
    return {
      ok: false,
      code: 'ASSISTANT_UNAVAILABLE',
      message:
        'Catline is unavailable right now. Check your connection and try again.',
      retryAfterSeconds: 0,
    };
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const retryAfterHeader = response.headers.get('Retry-After');
    const parsedRetryAfter = retryAfterHeader
      ? Number.parseInt(retryAfterHeader, 10)
      : 0;

    return {
      ok: false,
      code: readErrorCode(payload),
      message: readErrorMessage(payload)
        ?? 'Catline could not answer right now. Please try again.',
      retryAfterSeconds: Number.isFinite(parsedRetryAfter)
        ? Math.max(0, parsedRetryAfter)
        : 0,
    };
  }

  const root = asRecord(payload);
  const reply = root?.reply;

  if (typeof reply !== 'string' || reply.trim().length === 0) {
    return {
      ok: false,
      code: 'ASSISTANT_INVALID_RESPONSE',
      message: 'Catline could not read the answer. Please try again.',
      retryAfterSeconds: 0,
    };
  }

  return {
    ok: true,
    reply: reply.trim(),
    source: readReplySource(root?.source),
  };
}
