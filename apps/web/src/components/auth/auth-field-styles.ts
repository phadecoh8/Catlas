export const authFormClass = 'grid gap-md';

export const authFieldWrapperClass = 'grid gap-2xs';
export const authFieldLabelClass = 'text-tiny font-medium leading-none text-auth-text';
export const authFieldHelpClass = 'text-tiny leading-relaxed text-auth-muted';
export const authFieldIconClass = [
  'pointer-events-none',
  'absolute',
  'left-md',
  'top-1/2',
  'grid',
  'size-lg',
  '-translate-y-1/2',
  'place-items-center',
  'text-auth-muted',
].join(' ');

const authInputBaseClass = [
  'h-11',
  'w-full',
  'rounded-lg',
  'border',
  'border-auth-border-strong',
  'bg-auth-surface',
  'text-xs',
  'text-auth-text',
  'outline-none',
  'transition',
  'placeholder:text-auth-muted/60',
  'focus:border-auth-blue',
  'focus:ring-2',
  'focus:ring-auth-blue/20',
].join(' ');

export const authInputClass = `${authInputBaseClass} pl-5xl pr-md`;
export const authPasswordInputClass = `${authInputBaseClass} pl-5xl pr-6xl`;
export const authSelectClass = `${authInputBaseClass} appearance-none pl-5xl pr-5xl`;

export const authPasswordToggleClass = [
  'absolute',
  'right-xs',
  'top-1/2',
  'grid',
  'size-5xl',
  '-translate-y-1/2',
  'place-items-center',
  'rounded-lg',
  'text-auth-muted',
  'transition',
  'hover:text-auth-text',
  'focus-visible:outline-none',
  'focus-visible:ring-2',
  'focus-visible:ring-auth-blue/40',
].join(' ');

export const authSelectChevronClass = [
  'pointer-events-none',
  'absolute',
  'right-md',
  'top-1/2',
  'size-lg',
  '-translate-y-1/2',
  'text-auth-muted',
].join(' ');

export const authPrimaryButtonClass = [
  'group',
  'flex',
  'h-11',
  'w-full',
  'items-center',
  'justify-between',
  'rounded-lg',
  'bg-auth-blue',
  'px-xl',
  'text-xs',
  'font-semibold',
  'text-auth-ink',
  'transition',
  'hover:bg-auth-blue-hover',
  'focus-visible:outline-none',
  'focus-visible:ring-2',
  'focus-visible:ring-auth-blue/50',
  'disabled:cursor-wait',
  'disabled:opacity-70',
].join(' ');

export const authButtonIconClass = 'size-xl transition group-hover:translate-x-xs';

export const authErrorClass = [
  'rounded-lg',
  'border',
  'border-auth-error/30',
  'bg-auth-error/10',
  'px-md',
  'py-sm',
  'text-xs',
  'leading-relaxed',
  'text-auth-error',
].join(' ');

export const authSuccessClass = [
  'rounded-lg',
  'border',
  'border-auth-blue/30',
  'bg-auth-blue/10',
  'px-md',
  'py-sm',
  'text-xs',
  'leading-relaxed',
  'text-auth-blue',
].join(' ');

export const authNoteClass = 'mt-xl text-center text-xs leading-relaxed text-auth-muted';
export const authInlineLinkClass = 'font-semibold text-auth-blue transition hover:text-auth-blue-hover';
export const authTextButtonClass = 'font-semibold text-auth-blue transition hover:text-auth-blue-hover disabled:cursor-default disabled:text-auth-muted';

export const appFieldWrapperClass = authFieldWrapperClass;
export const appFieldLabelClass = 'text-xs font-semibold leading-none text-[var(--color-text)]';
export const appFieldHelpClass = 'text-xs leading-relaxed text-[var(--color-muted)]';
export const appFieldIconClass = 'pointer-events-none absolute left-md size-lg text-[var(--color-muted)]';

const appInputBaseClass = [
  'h-6xl',
  'w-full',
  'rounded-xl',
  'border',
  'border-[var(--color-border)]',
  'bg-[var(--color-bg)]',
  'text-sm',
  'text-[var(--color-text)]',
  'outline-none',
  'transition',
  'placeholder:text-[var(--color-muted)]/70',
  'focus:border-[var(--color-primary)]',
].join(' ');

export const appInputClass = `${appInputBaseClass} pl-5xl pr-md`;
export const appPasswordInputClass = `${appInputBaseClass} pl-5xl pr-6xl`;
export const appSelectClass = `${appInputBaseClass} appearance-none pl-5xl pr-5xl`;

export const appPasswordToggleClass = [
  'absolute',
  'right-xs',
  'top-1/2',
  'grid',
  'size-5xl',
  '-translate-y-1/2',
  'place-items-center',
  'rounded-lg',
  'text-[var(--color-muted)]',
  'transition',
  'hover:text-[var(--color-text)]',
  'focus-visible:outline-none',
  'focus-visible:ring-2',
  'focus-visible:ring-[var(--color-primary)]/40',
].join(' ');

export const appSelectChevronClass = 'pointer-events-none absolute right-md size-lg text-[var(--color-muted)]';

export const appPrimaryButtonClass = [
  'group',
  'flex',
  'h-6xl',
  'w-full',
  'items-center',
  'justify-between',
  'rounded-xl',
  'bg-[var(--color-primary)]',
  'px-xl',
  'text-sm',
  'font-semibold',
  'text-white',
  'transition',
  'hover:bg-[var(--color-primary-hover)]',
  'focus-visible:outline-none',
  'focus-visible:ring-2',
  'focus-visible:ring-[var(--color-primary)]/40',
  'disabled:cursor-wait',
  'disabled:opacity-70',
].join(' ');

export const appErrorClass = 'text-xs leading-relaxed text-[var(--color-error-text)]';
export const appSuccessClass = 'text-xs leading-relaxed text-[var(--color-success-text)]';
