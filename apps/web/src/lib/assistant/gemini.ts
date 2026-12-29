import type {
  AssistantChatMessage,
} from './types';

const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_TIMEOUT_MS = 20_000;

const SAFETY_SETTINGS = [
  {
    category: 'HARM_CATEGORY_HARASSMENT',
    threshold: 'BLOCK_MEDIUM_AND_ABOVE',
  },
  {
    category: 'HARM_CATEGORY_HATE_SPEECH',
    threshold: 'BLOCK_MEDIUM_AND_ABOVE',
  },
  {
    category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
    threshold: 'BLOCK_MEDIUM_AND_ABOVE',
  },
  {
    category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
    threshold: 'BLOCK_MEDIUM_AND_ABOVE',
  },
];

type GeminiContent = {
  role: 'user' | 'model';
  parts: Array<{
    text: string;
  }>;
};

type GeminiResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        thought?: boolean;
      }>;
    };
  }>;
};

export type GeminiReplyResult =
  | {
    ok: true;
    text: string;
  }
  | {
    ok: false;
    reason: 'not_configured' | 'rate_limited' | 'unavailable' | 'empty';
  };

function getGeminiApiKey(): string | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return null;
  }

  return apiKey;
}

function toGeminiContents(
  messages: AssistantChatMessage[],
): GeminiContent[] {
  const contents: GeminiContent[] = [];

  for (const message of messages) {
    const role = message.role === 'assistant'
      ? 'model'
      : 'user';
    const last = contents[contents.length - 1];

    if (last && last.role === role) {
      const firstPart = last.parts[0];

      if (firstPart) {
        firstPart.text = `${firstPart.text}\n\n${message.content}`;
      }

      continue;
    }

    contents.push({
      role,
      parts: [
        {
          text: message.content,
        },
      ],
    });
  }

  while (contents[0]?.role === 'model') {
    contents.shift();
  }

  return contents;
}

function readGeminiText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') {
    return '';
  }

  const data = payload as GeminiResponse;
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const textParts = parts
    .filter((part) => {
      return typeof part.text === 'string' && !part.thought;
    })
    .map((part) => {
      return part.text?.trim() ?? '';
    })
    .filter((text) => {
      return text.length > 0;
    });

  return textParts.join('\n')
    .trim();
}

export async function generateGeminiReply(input: {
  systemInstruction: string;
  messages: AssistantChatMessage[];
}): Promise<GeminiReplyResult> {
  const apiKey = getGeminiApiKey();

  if (!apiKey) {
    return {
      ok: false,
      reason: 'not_configured',
    };
  }

  const contents = toGeminiContents(input.messages);

  if (contents.length === 0) {
    return {
      ok: false,
      reason: 'empty',
    };
  }

  let response: Response;

  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: input.systemInstruction,
              },
            ],
          },
          contents,
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 512,
            topP: 0.8,
          },
          safetySettings: SAFETY_SETTINGS,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      },
    );
  } catch {
    return {
      ok: false,
      reason: 'unavailable',
    };
  }

  if (response.status === 429) {
    return {
      ok: false,
      reason: 'rate_limited',
    };
  }

  if (!response.ok) {
    console.error('Catline Gemini request failed', {
      status: response.status,
    });

    return {
      ok: false,
      reason: 'unavailable',
    };
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    return {
      ok: false,
      reason: 'empty',
    };
  }

  const text = readGeminiText(payload);

  if (!text) {
    return {
      ok: false,
      reason: 'empty',
    };
  }

  return {
    ok: true,
    text,
  };
}
