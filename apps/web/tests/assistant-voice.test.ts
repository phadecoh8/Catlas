// @vitest-environment node
import {
  afterEach,
  describe,
  expect,
  it,
} from 'vitest';
import {
  combineDraftAndSpeech,
  getSpeechRecognitionConstructor,
  readSpeechTranscript,
  voiceErrorMessage,
  type SpeechRecognitionResultLike,
} from '@/lib/assistant/voice';

function result(
  transcript: string,
  isFinal: boolean,
): SpeechRecognitionResultLike {
  return {
    isFinal,
    length: 1,
    0: {
      transcript,
    },
  };
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'window');
});

describe('assistant voice helpers', () => {
  it('finds the standard and webkit speech recognition constructors', () => {
    const StandardRecognition = class {};
    const WebkitRecognition = class {};

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        SpeechRecognition: StandardRecognition,
      },
    });
    expect(getSpeechRecognitionConstructor()).toBe(StandardRecognition);

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        webkitSpeechRecognition: WebkitRecognition,
      },
    });
    expect(getSpeechRecognitionConstructor()).toBe(WebkitRecognition);
  });

  it('returns null when speech recognition is unavailable', () => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
      },
    });

    expect(getSpeechRecognitionConstructor()).toBeNull();
  });

  it('reads final and interim speech results', () => {
    const transcript = readSpeechTranscript([
      result(' Where is ', true),
      result('the library?', false),
    ]);

    expect(transcript).toBe('Where is the library?');
  });

  it('combines typed text with speech', () => {
    expect(combineDraftAndSpeech('', ' hello ')).toBe('hello');
    expect(combineDraftAndSpeech(' ', 'hello')).toBe('hello');
    expect(combineDraftAndSpeech('Where is', 'the library?')).toBe(
      'Where is the library?',
    );
    expect(combineDraftAndSpeech('Where is ', ' ')).toBe('Where is');
  });

  it('maps speech errors to friendly messages', () => {
    expect(voiceErrorMessage('aborted')).toBe('');
    expect(voiceErrorMessage('not-allowed')).toContain('permission was denied');
    expect(voiceErrorMessage('audio-capture')).toContain('No microphone');
    expect(voiceErrorMessage('network')).toContain('connection');
    expect(voiceErrorMessage('no-speech')).toContain('No speech');
    expect(voiceErrorMessage('unknown')).toContain('type your message');
  });
});
