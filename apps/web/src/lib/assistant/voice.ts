export type SpeechRecognitionAlternativeLike = {
  transcript: string;
};

export type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0?: SpeechRecognitionAlternativeLike;
  length: number;
};

export type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};

export type SpeechRecognitionErrorEventLike = {
  error: string;
};

export type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

export type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

export function getSpeechRecognitionConstructor():
  SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const candidate = window as SpeechWindow;

  return candidate.SpeechRecognition
    ?? candidate.webkitSpeechRecognition
    ?? null;
}

export function readSpeechTranscript(
  results: ArrayLike<SpeechRecognitionResultLike>,
): string {
  const parts: string[] = [];

  for (let index = 0; index < results.length; index += 1) {
    const result = results[index];
    const part = result?.[0]?.transcript.trim();

    if (part) {
      parts.push(part);
    }
  }

  return parts.join(' ');
}

export function combineDraftAndSpeech(
  baseDraft: string,
  transcript: string,
): string {
  const base = baseDraft.trim();
  const spoken = transcript.trim();

  if (!base) {
    return spoken;
  }

  if (!spoken) {
    return base;
  }

  return `${base} ${spoken}`;
}

export function voiceErrorMessage(error: string): string {
  switch (error) {
    case 'aborted':
      return '';
    case 'audio-capture':
      return [
        'No microphone was found.',
        'Check your microphone or type your message.',
      ].join(' ');
    case 'network':
      return [
        'Voice input needs a working connection.',
        'Type your message or try again.',
      ].join(' ');
    case 'no-speech':
      return 'No speech was heard. Tap the mic and try again.';
    case 'not-allowed':
    case 'service-not-allowed':
      return [
        'Microphone permission was denied.',
        'Allow microphone access or type your message.',
      ].join(' ');
    default:
      return 'Voice input stopped. You can type your message instead.';
  }
}
