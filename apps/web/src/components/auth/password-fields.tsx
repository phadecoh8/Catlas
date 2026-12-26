'use client';

import {
  Eye,
  EyeOff,
  Lock,
  Mail,
} from 'lucide-react';
import {
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import {
  appFieldHelpClass,
  appFieldIconClass,
  appFieldLabelClass,
  appFieldWrapperClass,
  appInputClass,
  appPasswordInputClass,
  appPasswordToggleClass,
  authFieldHelpClass,
  authFieldIconClass,
  authFieldLabelClass,
  authFieldWrapperClass,
  authInputClass,
  authPasswordInputClass,
  authPasswordToggleClass,
} from '@/components/auth/auth-field-styles';

type FieldVariant = 'legacy' | 'auth' | 'app';

type AuthFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'id' | 'type'
> & {
  id: string;
  label: string;
  help?: ReactNode;
  fieldClassName?: string;
  variant?: FieldVariant;
};

const DEFAULT_FIELD_CLASS = 'admin-login-field';

type FieldLabelProps = {
  htmlFor: string;
  label: string;
};

function LegacyFieldLabel({
  htmlFor,
  label,
}: FieldLabelProps) {
  return (
    <label
      className="auth-field-label"
      htmlFor={htmlFor}
    >
      <span>{label}</span>
    </label>
  );
}

type StyledFieldParts = {
  helpClass: string;
  iconClass: string;
  inputClass: string;
  labelClass: string;
  wrapperClass: string;
};

function styledFieldParts(variant: 'auth' | 'app'): StyledFieldParts {
  if (variant === 'app') {
    return {
      helpClass: appFieldHelpClass,
      iconClass: appFieldIconClass,
      inputClass: appInputClass,
      labelClass: appFieldLabelClass,
      wrapperClass: appFieldWrapperClass,
    };
  }

  return {
    helpClass: authFieldHelpClass,
    iconClass: authFieldIconClass,
    inputClass: authInputClass,
    labelClass: authFieldLabelClass,
    wrapperClass: authFieldWrapperClass,
  };
}

export function EmailField({
  fieldClassName = DEFAULT_FIELD_CLASS,
  help,
  id,
  label,
  variant = 'legacy',
  ...inputProps
}: AuthFieldProps) {
  if (variant === 'legacy') {
    return (
      <div className={fieldClassName}>
        <LegacyFieldLabel
          htmlFor={id}
          label={label}
        />
        <input
          id={id}
          {...inputProps}
          type="email"
        />
        {help ? (
          <span className="auth-field-help">{help}</span>
        ) : null}
      </div>
    );
  }

  const parts = styledFieldParts(variant);

  return (
    <div className={parts.wrapperClass}>
      <label
        className={parts.labelClass}
        htmlFor={id}
      >
        {label}
      </label>
      <div className="relative">
        <Mail
          aria-hidden="true"
          className={parts.iconClass}
        />
        <input
          className={parts.inputClass}
          id={id}
          {...inputProps}
          type="email"
        />
      </div>
      {help ? (
        <span className={parts.helpClass}>{help}</span>
      ) : null}
    </div>
  );
}

export function PasswordField({
  fieldClassName = DEFAULT_FIELD_CLASS,
  help,
  id,
  label,
  variant = 'legacy',
  ...inputProps
}: AuthFieldProps) {
  const [isVisible, setIsVisible] = useState(false);
  const visibilityLabel = isVisible
    ? `Hide ${label.toLowerCase()}`
    : `Show ${label.toLowerCase()}`;

  function toggleVisibility() {
    setIsVisible((current) => {
      return !current;
    });
  }

  if (variant === 'legacy') {
    return (
      <div className={fieldClassName}>
        <LegacyFieldLabel
          htmlFor={id}
          label={label}
        />
        <div className="auth-password-control">
          <input
            id={id}
            {...inputProps}
            type={isVisible ? 'text' : 'password'}
          />
          <button
            aria-label={visibilityLabel}
            aria-pressed={isVisible}
            className="auth-password-toggle"
            onClick={toggleVisibility}
            type="button"
          >
            {isVisible ? (
              <EyeOff aria-hidden="true" />
            ) : (
              <Eye aria-hidden="true" />
            )}
          </button>
        </div>
        {help ? (
          <span className="auth-field-help">{help}</span>
        ) : null}
      </div>
    );
  }

  const parts = styledFieldParts(variant);
  const inputClass = variant === 'app'
    ? appPasswordInputClass
    : authPasswordInputClass;
  const toggleClass = variant === 'app'
    ? appPasswordToggleClass
    : authPasswordToggleClass;

  return (
    <div className={parts.wrapperClass}>
      <label
        className={parts.labelClass}
        htmlFor={id}
      >
        {label}
      </label>
      <div className="relative">
        <Lock
          aria-hidden="true"
          className={parts.iconClass}
        />
        <input
          className={inputClass}
          id={id}
          {...inputProps}
          type={isVisible ? 'text' : 'password'}
        />
        <button
          aria-label={visibilityLabel}
          aria-pressed={isVisible}
          className={toggleClass}
          onClick={toggleVisibility}
          type="button"
        >
          {isVisible ? (
            <EyeOff
              aria-hidden="true"
              className="size-lg"
            />
          ) : (
            <Eye
              aria-hidden="true"
              className="size-lg"
            />
          )}
        </button>
      </div>
      {help ? (
        <span className={parts.helpClass}>{help}</span>
      ) : null}
    </div>
  );
}
