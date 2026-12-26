import {
  ArrowRight,
} from 'lucide-react';
import type {
  ReactNode,
} from 'react';
import {
  appPrimaryButtonClass,
  authButtonIconClass,
  authPrimaryButtonClass,
} from '@/components/auth/auth-field-styles';

type AuthSubmitButtonProps = {
  children: ReactNode;
  disabled?: boolean;
  variant?: 'auth' | 'app';
};

export function AuthSubmitButton({
  children,
  disabled = false,
  variant = 'auth',
}: AuthSubmitButtonProps) {
  const isApp = variant === 'app';

  return (
    <button
      className={isApp ? appPrimaryButtonClass : authPrimaryButtonClass}
      disabled={disabled}
      type="submit"
    >
      <span>{children}</span>
      <ArrowRight
        aria-hidden="true"
        className={authButtonIconClass}
      />
    </button>
  );
}
