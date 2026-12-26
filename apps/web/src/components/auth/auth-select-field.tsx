'use client';

import type {
  ReactNode,
  SelectHTMLAttributes,
} from 'react';
import {
  appFieldHelpClass,
  appFieldIconClass,
  appFieldLabelClass,
  appFieldWrapperClass,
  appSelectClass,
  authFieldHelpClass,
  authFieldIconClass,
  authFieldLabelClass,
  authFieldWrapperClass,
  authSelectClass,
} from '@/components/auth/auth-field-styles';
import {
  OptionMenuSelect,
} from '@/components/ui/option-menu-select';

type AuthSelectFieldProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'id' | 'children'
> & {
  children: ReactNode;
  help?: ReactNode;
  icon: ReactNode;
  id: string;
  label: string;
  variant?: 'auth' | 'app';
};

export function AuthSelectField({
  children,
  help,
  icon,
  id,
  label,
  variant = 'auth',
  ...selectProps
}: AuthSelectFieldProps) {
  const isApp = variant === 'app';
  const wrapperClass = isApp ? appFieldWrapperClass : authFieldWrapperClass;
  const labelClass = isApp ? appFieldLabelClass : authFieldLabelClass;
  const iconClass = isApp ? appFieldIconClass : authFieldIconClass;
  const selectClass = isApp ? appSelectClass : authSelectClass;
  const helpClass = isApp ? appFieldHelpClass : authFieldHelpClass;

  return (
    <div className={wrapperClass}>
      <label
        className={labelClass}
        htmlFor={id}
      >
        {label}
      </label>
      <div className="relative">
        <span
          aria-hidden="true"
          className={iconClass}
        >
          {icon}
        </span>
        <OptionMenuSelect
          className={selectClass}
          id={id}
          variant={isApp ? 'app' : 'auth'}
          {...selectProps}
        >
          {children}
        </OptionMenuSelect>
      </div>
      {help ? (
        <span className={helpClass}>{help}</span>
      ) : null}
    </div>
  );
}
