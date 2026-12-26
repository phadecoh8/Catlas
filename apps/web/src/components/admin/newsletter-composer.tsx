'use client';

import {
  ValidatedForm,
} from '@/components/ui/validated-form';

import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  ImagePlus,
  Send,
} from 'lucide-react';
import {
  FounderPageLayout,
} from '@/components/admin/founder-page-layout';
import {
  uploadPhoto,
} from '@/lib/cloudinary/upload';

type NewsletterComposerProps = {
  previewMode: boolean;
};

type CountsState =
  | {
    kind: 'loading';
  }
  | {
    kind: 'ready';
    confirmed: number;
    pending: number;
    total: number;
  }
  | {
    kind: 'error';
    message: string;
  };

type SendResult = {
  sent?: number;
  failed?: number;
  total?: number;
  error?: {
    message?: string;
  };
};

export function NewsletterComposer({
  previewMode,
}: NewsletterComposerProps) {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [body, setBody] = useState('');
  const [contentFileName, setContentFileName] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [counts, setCounts] = useState<CountsState>({
    kind: 'loading',
  });
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState<'success' | 'error' | ''>(
    '',
  );

  const loadCounts = useCallback(async () => {
    if (previewMode) {
      return;
    }

    setCounts({
      kind: 'loading',
    });

    try {
      const response = await fetch('/api/founder/newsletter', {
        cache: 'no-store',
      });
      const result = (await response.json()
        .catch(() => null)) as {
          counts?: {
            total?: number;
            confirmed?: number;
            pending?: number;
          };
          error?: {
            message?: string;
          };
        } | null;

      if (!response.ok) {
        setCounts({
          kind: 'error',
          message:
            result?.error?.message
            ?? 'We could not load subscriber counts.',
        });
        return;
      }

      setCounts({
        kind: 'ready',
        total: result?.counts?.total ?? 0,
        confirmed: result?.counts?.confirmed ?? 0,
        pending: result?.counts?.pending ?? 0,
      });
    } catch {
      setCounts({
        kind: 'error',
        message: 'We could not load subscriber counts.',
      });
    }
  }, [previewMode]);

  useEffect(() => {
    void loadCounts();
  }, [loadCounts]);

  function handleCoverChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    setCoverFile(file);
  }

  async function handleContentFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.currentTarget.files?.[0];

    if (!file) {
      return;
    }

    setBody(await file.text());
    setContentFileName(file.name);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (previewMode || isSending) {
      return;
    }

    setIsSending(true);
    setMessage('');
    setMessageKind('');

    let coverImageUrl = '';

    try {
      if (coverFile) {
        const uploaded = await uploadPhoto(coverFile, 'newsletter-covers');

        coverImageUrl = uploaded.url;
      }

      const response = await fetch('/api/founder/newsletter/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title,
          subject,
          previewText,
          body,
          coverImageUrl,
        }),
      });
      const result = (await response.json()
        .catch(() => null)) as SendResult | null;

      if (!response.ok) {
        setMessageKind('error');
        setMessage(
          result?.error?.message
          ?? 'The newsletter could not be sent. Try again later.',
        );
        return;
      }

      const sent = result?.sent ?? 0;
      const failed = result?.failed ?? 0;
      const total = result?.total ?? sent + failed;

      setMessageKind('success');
      setMessage(
        failed > 0
          ? `Sent to ${sent} of ${total} confirmed subscribers. ` +
            `${failed} failed to send.`
          : `Sent to ${sent} confirmed subscribers.`,
      );
      setCoverFile(null);
      void loadCounts();
    } catch (error) {
      setMessageKind('error');
      setMessage(
        error instanceof Error
          ? error.message
          : 'The newsletter could not be sent. Try again later.',
      );
    } finally {
      setIsSending(false);
    }
  }

  const confirmedCount = counts.kind === 'ready'
    ? counts.confirmed
    : null;

  return (
    <FounderPageLayout
      previewMode={previewMode}
      subtitle="Prepare an update and send it to confirmed newsletter subscribers."
      title="Newsletter updates"
    >
      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
        <ValidatedForm
          className="grid gap-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6"
          onSubmit={handleSubmit}
        >
          <div>
            <h2 className="font-[var(--font-heading)] text-xl font-bold">
              Compose update
            </h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              Only confirmed subscribers receive newsletter updates.
            </p>
          </div>

          <label className="grid gap-2 text-sm font-medium">
            Newsletter title
            <input
              className="min-h-11 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              maxLength={160}
              onChange={(event) => setTitle(event.currentTarget.value)}
              placeholder="Give this update a title"
              value={title}
            />
          </label>

          <label className="grid gap-2 text-sm font-medium">
            Email subject
            <input
              className="min-h-11 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              maxLength={200}
              onChange={(event) => setSubject(event.currentTarget.value)}
              placeholder="What subscribers will see in their inbox"
              required
              value={subject}
            />
          </label>

          <label className="grid gap-2 text-sm font-medium">
            Inbox preview text
            <input
              className="min-h-11 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              maxLength={300}
              onChange={(event) => setPreviewText(
                event.currentTarget.value,
              )}
              placeholder="A short summary shown beside the subject"
              value={previewText}
            />
          </label>

          <label className="grid gap-2 text-sm font-medium">
            Newsletter content
            <textarea
              className="min-h-56 resize-y rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              onChange={(event) => setBody(event.currentTarget.value)}
              placeholder="Write the update for subscribers"
              required
              value={body}
            />
          </label>

          <label className="grid gap-2 text-sm font-medium">
            Upload newsletter content (.html or .txt)
            <input
              accept=".html,.txt,text/html,text/plain"
              className="block w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-sm text-[var(--color-muted)] file:mr-3 file:rounded-md file:border-0 file:bg-[var(--color-surface)] file:px-3 file:py-2 file:font-semibold file:text-[var(--color-text)]"
              onChange={handleContentFileChange}
              type="file"
            />
            {contentFileName ? (
              <span className="text-xs text-[var(--color-muted)]">
                Loaded {contentFileName} into the editor.
              </span>
            ) : null}
          </label>

          <label className="grid gap-2 text-sm font-medium">
            Cover image (optional)
            <span className="flex min-h-12 items-center gap-3 rounded-md border border-dashed border-[var(--color-border)] px-3 text-sm text-[var(--color-muted)]">
              <ImagePlus aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span className="min-w-0 flex-1 truncate">
                {coverFile?.name || 'Choose an image for the newsletter'}
              </span>
              <input
                accept="image/*"
                className="sr-only"
                onChange={handleCoverChange}
                type="file"
              />
            </span>
          </label>

          <div className="rounded-lg border border-[var(--color-border)] p-4">
            <p className="text-sm font-semibold">Recipients</p>
            {previewMode ? (
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Recipient data is not loaded in dashboard preview mode.
              </p>
            ) : counts.kind === 'loading' ? (
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Loading confirmed subscribers...
              </p>
            ) : counts.kind === 'error' ? (
              <p className="mt-1 text-sm text-[var(--color-error-text)]">
                {counts.message}
              </p>
            ) : (
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                {counts.confirmed} confirmed subscribers. {counts.pending}{' '}
                pending confirmation out of {counts.total} total.
              </p>
            )}
          </div>

          {message ? (
            <p
              className={`text-sm ${
                messageKind === 'error'
                  ? 'text-[var(--color-error-text)]'
                  : 'text-[var(--color-success-text)]'
              }`}
              role={messageKind === 'error' ? 'alert' : 'status'}
            >
              {message}
            </p>
          ) : null}

          <button
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-[var(--color-primary)] px-5 font-semibold text-white hover:brightness-110 disabled:opacity-60"
            disabled={previewMode || isSending}
            type="submit"
          >
            <Send aria-hidden="true" className="h-4 w-4" />
            {isSending ? 'Sending newsletter...' : 'Send newsletter'}
          </button>
          <p className="text-xs text-[var(--color-muted)]">
            {previewMode
              ? 'Sending is disabled in dashboard preview mode.'
              : confirmedCount === 0
                ? 'No confirmed subscribers yet. The newsletter cannot be sent until at least one subscriber confirms.'
                : 'Each confirmed subscriber receives their own unsubscribe link.'}
          </p>
        </ValidatedForm>

        <aside
          aria-label="Newsletter preview"
          className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]"
        >
          <div className="border-b border-[var(--color-border)] px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
              Email preview
            </p>
            <h2 className="mt-1 font-semibold">
              {subject || 'Your subject line'}
            </h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              {previewText || 'Inbox preview text will appear here.'}
            </p>
          </div>
          <article className="p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-primary)]">
              Catlas newsletter
            </p>
            {coverFile ? (
              <p className="mt-3 text-xs text-[var(--color-muted)]">
                Cover attached: {coverFile.name}
              </p>
            ) : null}
            <h3 className="mt-5 font-[var(--font-heading)] text-2xl font-bold">
              {title || 'Newsletter title'}
            </h3>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[var(--color-muted)]">
              {body || 'Your newsletter content preview will appear here.'}
            </p>
            <div className="mt-8 border-t border-[var(--color-border)] pt-4 text-xs text-[var(--color-muted)]">
              Catlas updates | Unsubscribe link included in every email
            </div>
          </article>
        </aside>
      </div>
    </FounderPageLayout>
  );
}
