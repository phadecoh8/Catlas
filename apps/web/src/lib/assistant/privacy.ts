import type {
  AssistantChatMessage,
} from './types';

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

const NAME_WORD = '(?!(?:and|or|but|is|am|are|was|were|be|been|the|a|an|'
  + 'my|your|our|their|this|that|these|those|not|no|wrong|missing|shown|'
  + 'editable|change|how|what|where|when|why|who|can|do|does|did|please|'
  + 'help|i|you|we|it)\\b)[A-Za-z][A-Za-z\'-]*';

const NAME_PATTERN = new RegExp(
  '\\b((?:my|full|first|last|surname)\\s+name|call\\s+me)\\b'
  + `(\\s*(?:(?:is|:|=)\\s*)?)(${NAME_WORD}(?:\\s+${NAME_WORD}){0,3})`,
  'gi',
);

const PASSWORD_PATTERN = new RegExp(
  '\\b(password|passcode|otp|verification code|pin)\\b'
  + '(\\s*(?:is|:|=)\\s*)([^\\s,.;]+)',
  'gi',
);

const PHONE_PATTERN =
  /(?:\+?234[\s-]?\d(?:[\s-]?\d){8,12}|\b0\d(?:[\s-]?\d){8,10}|\b\d{10,15}\b)/g;

const KEYWORD_ID_PATTERN = new RegExp(
  '\\b(jamb|matric|registration(?:\\s+number)?|reg\\.?\\s*no\\.?|'
  + 'student\\s+id|application\\s+number)\\b'
  + '(\\s*(?:(?:is|no\\.?|number)\\s*)?[:=]?\\s*)'
  + '([A-Za-z0-9][A-Za-z0-9/-]*\\d[A-Za-z0-9/-]*)',
  'gi',
);

const LONG_ID_PATTERN =
  /\b(?=(?:[A-Za-z0-9/-]*\d){8})[A-Za-z0-9/-]{8,}\b/g;

const REMOVED_DETAIL = '[removed personal detail]';

export type SanitizedMessageResult = {
  messages: AssistantChatMessage[];
  removedPersonalData: boolean;
};

export type SanitizedTextResult = {
  text: string;
  removedPersonalData: boolean;
};

export function sanitizeTextForAssistant(
  input: string,
): SanitizedTextResult {
  let removedPersonalData = false;
  let text = input;

  function replacePattern(
    pattern: RegExp,
    replacement: string | ((...args: string[]) => string),
  ): void {
    const next = text.replace(
      pattern,
      replacement as (
        substring: string,
        ...args: string[]
      ) => string,
    );

    if (next !== text) {
      removedPersonalData = true;
      text = next;
    }
  }

  replacePattern(EMAIL_PATTERN, REMOVED_DETAIL);
  replacePattern(NAME_PATTERN, (
    _match,
    label,
    separator,
  ) => {
    return `${label}${separator}${REMOVED_DETAIL}`;
  });
  replacePattern(PASSWORD_PATTERN, (
    _match,
    label,
    separator,
  ) => {
    return `${label}${separator}${REMOVED_DETAIL}`;
  });
  replacePattern(PHONE_PATTERN, REMOVED_DETAIL);
  replacePattern(KEYWORD_ID_PATTERN, (
    _match,
    label,
    separator,
  ) => {
    return `${label}${separator}${REMOVED_DETAIL}`;
  });
  replacePattern(LONG_ID_PATTERN, REMOVED_DETAIL);

  return {
    text,
    removedPersonalData,
  };
}

export function sanitizeMessagesForAssistant(
  messages: AssistantChatMessage[],
): SanitizedMessageResult {
  let removedPersonalData = false;
  const sanitizedMessages = messages.map((message) => {
    if (message.role !== 'user') {
      return {
        role: message.role,
        content: message.content,
      };
    }

    const sanitized = sanitizeTextForAssistant(message.content);

    if (sanitized.removedPersonalData) {
      removedPersonalData = true;
    }

    return {
      role: message.role,
      content: sanitized.text,
    };
  });

  return {
    messages: sanitizedMessages,
    removedPersonalData,
  };
}
