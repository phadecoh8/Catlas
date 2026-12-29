import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  CatlineChat,
} from '@/components/assistant/catline-chat';
import type {
  SpeechRecognitionEventLike,
  SpeechRecognitionLike,
} from '@/lib/assistant/voice';

vi.mock('@/components/cats/calm-cat-head', () => {
  return {
    CalmCatHead: () => null,
  };
});

class FakeRecognition implements SpeechRecognitionLike {
  static lastInstance: FakeRecognition | null = null;
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null = null;
  onerror: ((event: {
    error: string
  }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();

  constructor() {
    FakeRecognition.lastInstance = this;
  }
}

function renderChat(overrides: {
  isSending?: boolean;
  suggestions?: string[];
  onSend?: (text: string, attachments: string[]) => void;
  onClear?: () => void;
} = {
}) {
  const onSend = overrides.onSend ?? vi.fn();
  const onClear = overrides.onClear ?? vi.fn();

  const rendered = render(
    <CatlineChat
      agentName="Customer service"
      isSending={overrides.isSending ?? false}
      messages={[]}
      onClear={onClear}
      onSend={onSend}
      suggestions={overrides.suggestions ?? []}
    />,
  );

  return {
    ...rendered,
    onSend,
    onClear,
  };
}

function removeRecognitionGlobals() {
  Reflect.deleteProperty(window, 'SpeechRecognition');
  Reflect.deleteProperty(window, 'webkitSpeechRecognition');
}

afterEach(() => {
  removeRecognitionGlobals();
  FakeRecognition.lastInstance = null;
  vi.restoreAllMocks();
});

describe('Catline chat composer', () => {
  it('asks what kind of file to attach and filters the picker', () => {
    const {
      container,
    } = renderChat();
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const clickSpy = vi.spyOn(input, 'click')
      .mockImplementation(() => {
        // Do not open a real file dialog in jsdom.
      });
    const plusButton = screen.getByRole('button', {
      name: 'Add pictures, files or videos',
    });

    fireEvent.click(plusButton);
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(screen.getByRole('menuitem', {
      name: 'Pictures',
    })).toBeTruthy();
    expect(screen.getByRole('menuitem', {
      name: 'Files',
    })).toBeTruthy();
    expect(screen.getByRole('menuitem', {
      name: 'Videos',
    })).toBeTruthy();

    fireEvent.click(screen.getByRole('menuitem', {
      name: 'Pictures',
    }));
    expect(input.accept).toBe('image/*');
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.click(plusButton);
    fireEvent.click(screen.getByRole('menuitem', {
      name: 'Videos',
    }));
    expect(input.accept).toBe('video/*');

    fireEvent.click(plusButton);
    fireEvent.click(screen.getByRole('menuitem', {
      name: 'Files',
    }));
    expect(input.accept).toBe('*/*');
  });

  it('explains when voice input is not supported', () => {
    removeRecognitionGlobals();
    renderChat();

    fireEvent.click(screen.getByRole('button', {
      name: 'Speak to Catline',
    }));

    expect(screen.getByRole('status').textContent).toContain(
      'not supported',
    );
  });

  it('starts and stops voice input and inserts the transcript', () => {
    removeRecognitionGlobals();
    Object.defineProperty(window, 'SpeechRecognition', {
      configurable: true,
      value: FakeRecognition,
    });
    renderChat();

    fireEvent.click(screen.getByRole('button', {
      name: 'Speak to Catline',
    }));
    const recognition = FakeRecognition.lastInstance;

    expect(recognition).not.toBeNull();
    expect(recognition?.start).toHaveBeenCalledTimes(1);
    expect(recognition?.lang).toBe('en-NG');
    expect(screen.getByRole('status').textContent).toContain('Listening');

    act(() => {
      recognition?.onresult?.({
        resultIndex: 0,
        results: [
          {
            isFinal: true,
            length: 1,
            0: {
              transcript: 'How do I sign in?',
            },
          },
        ],
      });
    });

    expect((screen.getByLabelText('Message Catline') as HTMLTextAreaElement).value)
      .toBe('How do I sign in?');

    fireEvent.click(screen.getByRole('button', {
      name: 'Stop voice input',
    }));
    expect(recognition?.stop).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', {
      name: 'Speak to Catline',
    }).getAttribute('aria-pressed')).toBe('false');
  });

  it('sends a suggested prompt', () => {
    const onSend = vi.fn();

    renderChat({
      suggestions: ['What is Catlas?'],
      onSend,
    });

    fireEvent.click(screen.getByRole('button', {
      name: 'What is Catlas?',
    }));

    expect(onSend).toHaveBeenCalledWith('What is Catlas?', []);
  });
});
