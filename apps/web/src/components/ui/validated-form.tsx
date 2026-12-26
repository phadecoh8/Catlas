'use client';

import {
  useId,
  useState,
  type FormHTMLAttributes,
  type ChangeEvent,
  type SubmitEvent,
} from 'react';
import {
  AlertCircle,
} from 'lucide-react';

type ValidationNotice = {
  message: string;
  name: string;
};

type ValidatedFormProps = FormHTMLAttributes<HTMLFormElement>;

function getFieldLabel(
  form: HTMLFormElement,
  control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
): string {
  const linkedLabel = control.labels?.[0]?.textContent?.trim();

  if (linkedLabel) {
    return linkedLabel;
  }

  const menuTrigger = form.querySelector<HTMLElement>(
    `[data-option-menu-trigger="${control.name}"]`,
  );
  const menuLabel = menuTrigger?.closest('label')?.textContent?.trim();

  if (menuLabel) {
    return menuLabel;
  }

  if (menuTrigger?.id) {
    const explicitMenuLabel = form.querySelector<HTMLLabelElement>(
      `label[for="${menuTrigger.id}"]`,
    )?.textContent?.trim();

    if (explicitMenuLabel) {
      return explicitMenuLabel;
    }
  }

  return control.name || 'this field';
}

function getFieldMessage(
  field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  label: string,
): string {
  if (field.validity.valueMissing) {
    return `Please fill in ${label}.`;
  }

  if (field.validity.typeMismatch && field.type === 'email') {
    return `Enter a valid email address for ${label}.`;
  }

  return `Check the value entered for ${label}.`;
}

export function ValidatedForm({
  children,
  onChangeCapture,
  onSubmitCapture,
  ...props
}: ValidatedFormProps) {
  const noticeId = useId();
  const [notice, setNotice] = useState<ValidationNotice | null>(null);

  function handleChangeCapture(event: ChangeEvent<HTMLFormElement>) {
    if (notice) {
      setNotice(null);
      event.currentTarget
        .querySelectorAll('[aria-invalid="true"]')
        .forEach((field) => {
          field.removeAttribute('aria-invalid');
          field.removeAttribute('aria-describedby');
        });
    }

    onChangeCapture?.(event);
  }

  function handleSubmitCapture(event: SubmitEvent<HTMLFormElement>) {
    const form = event.currentTarget;

    if (!form.checkValidity()) {
      event.preventDefault();
      event.stopPropagation();

      const invalidMenu = form.querySelector<HTMLElement>(
        '[data-option-menu-trigger][aria-required="true"][data-option-menu-empty="true"]',
      );
      const invalidControl = Array.from(form.elements)
        .find((element) => (
          element instanceof HTMLInputElement
          || element instanceof HTMLSelectElement
          || element instanceof HTMLTextAreaElement
        ) && !element.validity.valid);

      if (invalidMenu) {
        const label = form.querySelector<HTMLLabelElement>(
          `label[for="${invalidMenu.id}"]`,
        )?.textContent?.trim() || 'this field';

        invalidMenu.setAttribute('aria-invalid', 'true');
        invalidMenu.setAttribute(
          'aria-describedby',
          noticeId,
        );
        invalidMenu.focus();
        setNotice({
          message: `Please choose ${label}.`,
          name: invalidMenu.dataset.optionMenuTrigger ?? invalidMenu.id,
        });
      } else if (invalidControl) {
        const isControl = (
          invalidControl instanceof HTMLInputElement
          || invalidControl instanceof HTMLSelectElement
          || invalidControl instanceof HTMLTextAreaElement
        );

        if (isControl) {
          const label = getFieldLabel(form, invalidControl);
          const name = invalidControl.name || invalidControl.id;
          const trigger = invalidControl.name
            ? form.querySelector<HTMLElement>(
              `[data-option-menu-trigger="${invalidControl.name}"]`,
            )
            : null;
          const focusTarget = trigger ?? invalidControl;

          focusTarget.setAttribute('aria-invalid', 'true');
          focusTarget.setAttribute(
            'aria-describedby',
            noticeId,
          );
          focusTarget.focus();
          setNotice({
            message: getFieldMessage(invalidControl, label),
            name,
          });
        }
      }

      return;
    }

    setNotice(null);
    onSubmitCapture?.(event);
  }

  return (
    <form
      {...props}
      noValidate
      onChangeCapture={handleChangeCapture}
      onSubmitCapture={handleSubmitCapture}
    >
      {notice ? (
        <div
          className="form-field-validation-notice"
          id={noticeId}
          role="alert"
        >
          <AlertCircle aria-hidden="true" />
          <span>{notice.message}</span>
        </div>
      ) : null}
      {children}
    </form>
  );
}
