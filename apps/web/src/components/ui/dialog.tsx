'use client';

import {
  useEffect,
  useId,
} from 'react';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busyLabel?: string;
  isBusy?: boolean;
  errorMessage?: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  busyLabel = 'Working...',
  cancelLabel = 'Cancel',
  confirmLabel = 'Delete',
  errorMessage = '',
  isBusy = false,
  message,
  onCancel,
  onConfirm,
  open,
  title,
}: ConfirmDialogProps) {
  const headingId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isBusy) {
        onCancel();
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    isBusy,
    onCancel,
    open,
  ]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="confirm-dialog-overlay"
      onClick={isBusy ? undefined : onCancel}
      role="presentation"
    >
      <section
        aria-describedby={descriptionId}
        aria-labelledby={headingId}
        aria-modal="true"
        className="confirm-dialog"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <h2 id={headingId}>{title}</h2>
        <p id={descriptionId}>{message}</p>
        {errorMessage ? (
          <p
            className="confirm-dialog-error"
            role="alert"
          >
            {errorMessage}
          </p>
        ) : null}
        <div className="confirm-dialog-actions">
          <button
            className="confirm-dialog-cancel"
            disabled={isBusy}
            onClick={onCancel}
            type="button"
          >
            {cancelLabel}
          </button>
          <button
            className="confirm-dialog-confirm"
            disabled={isBusy}
            onClick={onConfirm}
            type="button"
          >
            {isBusy ? busyLabel : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
