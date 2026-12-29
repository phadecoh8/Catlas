'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  FileText,
  Image as ImageIcon,
  Mic,
  Plus,
  Send,
  Video,
  X,
} from 'lucide-react';
import {
  CalmCatHead,
} from '@/components/cats/calm-cat-head';
import {
  combineDraftAndSpeech,
  getSpeechRecognitionConstructor,
  readSpeechTranscript,
  voiceErrorMessage,
  type SpeechRecognitionLike,
} from '@/lib/assistant/voice';
import {
  type CatlineStoredMessage,
  createId,
} from '@/lib/catline-history';

type CatlineChatProps = {
  agentName: string;
  isSending: boolean;
  messages: CatlineStoredMessage[];
  suggestions: string[];
  onClear: () => void;
  onSend: (text: string, attachments: string[]) => void;
};

type PendingAttachment = {
  id: string;
  name: string;
};

type AttachmentKind = 'picture' | 'file' | 'video';

type AttachmentOption = {
  kind: AttachmentKind;
  label: string;
  accept: string;
};

const ATTACHMENT_OPTIONS: AttachmentOption[] = [
  {
    kind: 'picture',
    label: 'Pictures',
    accept: 'image/*',
  },
  {
    kind: 'file',
    label: 'Files',
    accept: '*/*',
  },
  {
    kind: 'video',
    label: 'Videos',
    accept: 'video/*',
  },
];

function AttachmentIcon({
  kind,
}: {
  kind: AttachmentKind;
}) {
  if (kind === 'picture') {
    return <ImageIcon aria-hidden="true" />;
  }

  if (kind === 'video') {
    return <Video aria-hidden="true" />;
  }

  return <FileText aria-hidden="true" />;
}

export function CatlineChat({
  agentName,
  isSending,
  messages,
  suggestions,
  onClear,
  onSend,
}: CatlineChatProps) {
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [attachmentMenuOpen, setAttachmentMenuOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseDraftRef = useRef('');
  const isEmpty = messages.length === 0;

  useEffect(() => {
    return () => {
      const recognition = recognitionRef.current;

      recognitionRef.current = null;

      if (recognition) {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        recognition.abort();
      }
    };
  }, []);

  function addAttachments(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);

    setAttachments((current) => [
      ...current,
      ...files.map((file) => ({
        id: createId(),
        name: file.name,
      })),
    ]);
    event.target.value = '';
  }

  function removeAttachment(id: string) {
    setAttachments((current) =>
      current.filter((attachment) => attachment.id !== id));
  }

  function chooseAttachmentKind(option: AttachmentOption) {
    setAttachmentMenuOpen(false);

    const input = fileInputRef.current;

    if (!input) {
      return;
    }

    input.accept = option.accept;
    input.click();
  }

  function clearComposer() {
    setDraft('');
    setAttachments([]);
  }

  function cancelListening() {
    const recognition = recognitionRef.current;

    recognitionRef.current = null;

    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
    }

    setIsListening(false);
  }

  function stopListening() {
    const recognition = recognitionRef.current;

    recognitionRef.current = null;

    if (recognition) {
      recognition.onend = null;
      recognition.stop();
    }

    setIsListening(false);
  }

  function startListening() {
    const Recognition = getSpeechRecognitionConstructor();

    if (!Recognition) {
      setVoiceNotice(
        'Voice input is not supported in this browser. Type your message instead.',
      );
      return;
    }

    const recognition = new Recognition();

    recognition.lang = 'en-NG';
    recognition.continuous = true;
    recognition.interimResults = true;
    baseDraftRef.current = draft;
    recognition.onresult = (event) => {
      const transcript = readSpeechTranscript(event.results);

      setDraft(combineDraftAndSpeech(baseDraftRef.current, transcript));
    };
    recognition.onerror = (event) => {
      const message = voiceErrorMessage(event.error);

      if (message) {
        setVoiceNotice(message);
      }
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setIsListening(false);
      }
    };
    recognitionRef.current = recognition;

    try {
      recognition.start();
      setVoiceNotice('');
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceNotice(
        [
          'Voice input could not start.',
          'Check your microphone permission and try again.',
        ].join(' '),
      );
    }
  }

  function toggleListening() {
    if (isListening) {
      stopListening();
      return;
    }

    startListening();
  }

  function handleSuggestion(suggestion: string) {
    if (isSending) {
      return;
    }

    cancelListening();
    setAttachmentMenuOpen(false);
    setVoiceNotice('');
    clearComposer();
    onSend(suggestion, []);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSending) {
      return;
    }

    const text = draft.trim();
    const names = attachments.map((attachment) => attachment.name);

    if (!text && names.length === 0) {
      return;
    }

    cancelListening();
    setAttachmentMenuOpen(false);
    setVoiceNotice('');

    if (text.toLowerCase() === 'cmd clear') {
      clearComposer();
      onClear();
      return;
    }

    onSend(text, names);
    clearComposer();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <div className={isEmpty ? 'catline-chat empty' : 'catline-chat'}>
      <div
        aria-busy={isSending}
        aria-live="polite"
        className="catline-messages"
        role="log"
      >
        {isEmpty ? (
          <section
            aria-labelledby="catline-heading"
            className="catline-welcome"
          >
            <CalmCatHead className="catline-cat" size={140} />
            <h1 id="catline-heading">Hello from Catline</h1>
            <p>Your Catlas AI assistant is here to help.</p>
            <p className="catline-agent-hint">Agent: {agentName}</p>
            <p className="catline-welcome-note">
              Catline is an AI assistant and cannot access your account.
              Customer service answers Catlas questions from the curated
              knowledge base; General assistant answers other questions.
            </p>
            {suggestions.length > 0 && (
              <div
                aria-label="Suggested prompts"
                className="catline-suggestions"
                role="group"
              >
                {suggestions.map((suggestion) => (
                  <button
                    disabled={isSending}
                    key={suggestion}
                    onClick={() => handleSuggestion(suggestion)}
                    type="button"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          messages.map((message) => (
            <div
              className={`catline-message ${message.role}`}
              key={message.id}
            >
              {message.role === 'assistant' && (
                <span className="catline-message-author">Catline AI</span>
              )}
              <span className="catline-message-text">{message.text}</span>
              {message.attachments && message.attachments.length > 0 && (
                <span className="catline-message-attachments">
                  {message.attachments.map((name) => (
                    <span key={name}>{name}</span>
                  ))}
                </span>
              )}
            </div>
          ))
        )}
        {isSending && (
          <div
            aria-label="Catline is thinking"
            className="catline-message assistant pending"
          >
            <span className="catline-message-author">Catline AI</span>
            <span className="catline-message-text">
              Catline is thinking...
            </span>
          </div>
        )}
      </div>
      <ValidatedForm className="catline-composer" onSubmit={handleSubmit}>
        <div className="catline-composer-box">
          {attachments.length > 0 && (
            <ul className="catline-attachments">
              {attachments.map((attachment) => (
                <li key={attachment.id}>
                  <span className="catline-attachment-name">
                    {attachment.name}
                  </span>
                  <button
                    aria-label={`Remove ${attachment.name}`}
                    onClick={() => removeAttachment(attachment.id)}
                    type="button"
                  >
                    <X aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className="sr-only" htmlFor="catline-message">
            Message Catline
          </label>
          <textarea
            id="catline-message"
            maxLength={2000}
            onKeyDown={handleKeyDown}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask Catline anything..."
            rows={1}
            value={draft}
          />
          <div className="catline-composer-actions">
            <div className="catline-attachment-picker">
              <button
                aria-controls="catline-attachment-menu"
                aria-expanded={attachmentMenuOpen}
                aria-haspopup="menu"
                aria-label="Add pictures, files or videos"
                className="catline-composer-button"
                disabled={isSending}
                onClick={() => setAttachmentMenuOpen((open) => !open)}
                type="button"
              >
                <Plus aria-hidden="true" />
              </button>
              {attachmentMenuOpen && (
                <>
                  <button
                    aria-label="Close attachment menu"
                    className="catline-attachment-menu-backdrop"
                    onClick={() => setAttachmentMenuOpen(false)}
                    tabIndex={-1}
                    type="button"
                  />
                  <div
                    className="catline-attachment-menu"
                    id="catline-attachment-menu"
                    role="menu"
                  >
                    {ATTACHMENT_OPTIONS.map((option) => (
                      <button
                        key={option.kind}
                        onClick={() => chooseAttachmentKind(option)}
                        role="menuitem"
                        type="button"
                      >
                        <AttachmentIcon kind={option.kind} />
                        <span>{option.label}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            <span className="catline-composer-spacer" />
            <button
              aria-label={isListening
                ? 'Stop voice input'
                : 'Speak to Catline'}
              aria-pressed={isListening}
              className={`catline-composer-button${
                isListening ? ' listening' : ''
              }`}
              disabled={isSending}
              onClick={toggleListening}
              title={isListening
                ? 'Stop voice input'
                : 'Speak to Catline'}
              type="button"
            >
              <Mic aria-hidden="true" />
            </button>
            <button
              aria-label={isSending
                ? 'Catline is thinking'
                : 'Send message'}
              className="catline-composer-button send"
              disabled={
                isSending || (!draft.trim() && attachments.length === 0)
              }
              type="submit"
            >
              <Send aria-hidden="true" />
            </button>
          </div>
          {isListening ? (
            <p className="catline-voice-status listening" role="status">
              Listening... Tap the mic again to stop.
            </p>
          ) : voiceNotice ? (
            <p className="catline-voice-status error" role="status">
              {voiceNotice}
            </p>
          ) : null}
          <input
            aria-hidden="true"
            className="catline-file-input"
            multiple
            onChange={addAttachments}
            ref={fileInputRef}
            tabIndex={-1}
            type="file"
          />
        </div>
      </ValidatedForm>
      <p className="catline-privacy-note">
        Catline is an AI assistant. Chats stay on this device. Do not include
        personal details such as emails, phone numbers or ID numbers; they are
        removed before sending. Pictures, files and videos stay on this device
        and are not sent yet.
      </p>
    </div>
  );
}
