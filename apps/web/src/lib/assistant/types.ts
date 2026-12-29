export type AssistantAgentId = 'customer-service' | 'general';

export type AssistantMessageRole = 'user' | 'assistant';

export type AssistantChatMessage = {
  role: AssistantMessageRole;
  content: string;
};

export type AssistantReplySource = 'gemini' | 'faq';

export type AssistantChatSuccess = {
  ok: true;
  reply: string;
  source: AssistantReplySource;
};

export type AssistantChatFailure = {
  ok: false;
  code: string;
  message: string;
  retryAfterSeconds: number;
};

export type AssistantChatResult =
  | AssistantChatSuccess
  | AssistantChatFailure;
