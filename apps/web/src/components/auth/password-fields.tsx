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

type AuthFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'id' | 'type'
> & {
  id: string;
  label: string;
  help?: ReactNode;
  fieldClassName?: string;
};

const DEFAULT_FIELD_CLASS = 'admin-login-field';

function FieldLabel({
  htmlFor,
  icon,
  label,
}: {
  htmlFor: string;
  icon: ReactNode;
  label: string;
}) {
  return (
    <label
      className="auth-field-label"
      htmlFor={htmlFor}
    >
      {icon}
      <span>{label}</span>
    </label>
  );
}

export function EmailField({
  fieldClassName = DEFAULT_FIELD_CLASS,
  help,
  id,
  label,
  ...inputProps
}: AuthFieldProps) {
  return (
    <div className={fieldClassName}>
      <FieldLabel
        htmlFor={id}
        icon={(
          <Mail
            aria-hidden="true"
            className="auth-field-icon"
          />
        )}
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

export function PasswordField({
  fieldClassName = DEFAULT_FIELD_CLASS,
  help,
  id,
  label,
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

  return (
    <div className={fieldClassName}>
      <FieldLabel
        htmlFor={id}
        icon={(
          <Lock
            aria-hidden="true"
            className="auth-field-icon"
          />
        )}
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
