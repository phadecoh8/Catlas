'use client';

import {
  ArrowLeft,
} from 'lucide-react';
import Link from 'next/link';
import {
  useState,
  type ReactNode,
} from 'react';

export function AppBackLink({
  className = 'app-back-link',
  href,
  iconClassName = 'app-back-icon',
  label,
  children,
}: {
  className?: string;
  href: string;
  iconClassName?: string;
  label: string;
  children?: ReactNode;
}) {
  const [isNavigating, setIsNavigating] = useState(false);

  return (
    <Link
      aria-busy={isNavigating}
      aria-label={label}
      className={className}
      href={href}
      onClick={() => setIsNavigating(true)}
    >
      <ArrowLeft
        aria-hidden="true"
        className={
          isNavigating
            ? `${iconClassName} is-pending`
            : iconClassName
        }
      />
      {children}
    </Link>
  );
}
