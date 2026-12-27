import Link from 'next/link';
import {
  Navigation,
  Sparkles,
} from 'lucide-react';
import type {
  ReactNode,
} from 'react';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  ThemeToggle,
} from '@/components/layout/theme-toggle';

type AuthTab = 'login' | 'signup';

type AuthShellProps = {
  activeTab?: AuthTab;
  children: ReactNode;
  description?: ReactNode;
  eyebrow: string;
  title: ReactNode;
  titleId: string;
};

const tabBaseClass = 'rounded-lg px-md py-sm text-center text-xs font-semibold transition';

function tabClass(isActive: boolean): string {
  if (isActive) {
    return `${tabBaseClass} bg-auth-raised text-auth-blue`;
  }

  return `${tabBaseClass} text-auth-muted hover:text-auth-text`;
}

export function AuthShell({
  activeTab,
  children,
  description,
  eyebrow,
  title,
  titleId,
}: AuthShellProps) {
  return (
    <main className="min-h-svh overflow-x-hidden bg-auth-bg text-auth-text auth:grid auth:grid-cols-[47.6%_1fr]">
      <aside
        aria-label="About Catlas"
        className="relative hidden min-h-svh overflow-hidden bg-auth-bg bg-cover bg-center auth:flex auth:bg-[url('/auth-campus.jpg')]"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-b from-auth-bg/55 via-auth-bg/25 to-auth-bg/95"
        />
        <div className="relative z-10 flex min-h-svh w-full flex-col px-5xl py-5xl">
          <Link
            aria-label="Catlas home"
            className="inline-flex w-fit items-center gap-md text-lg font-semibold text-white"
            href="/"
          >
            <span className="block size-6xl shrink-0 overflow-hidden rounded-xl">
              <CatlasLogo
                variant="theme"
              />
            </span>
            <span>Catlas</span>
          </Link>

          <div className="flex flex-1 flex-col justify-center py-5xl">
            <div
              className="max-w-full"
              style={{
                width: 'min(100%, 36rem)',
              }}
            >
              <p className="inline-flex w-fit items-center gap-xs rounded-full border border-white/10 bg-auth-bg/80 px-md py-xs text-tiny font-medium text-white backdrop-blur-sm">
                <Sparkles
                  aria-hidden="true"
                  className="size-md text-auth-blue"
                />
                Built for campus life
              </p>

              <p className="mt-xl text-4xl font-medium leading-none tracking-tight text-white auth:text-5xl xl:text-6xl">
                Every class.
                <br />
                Every building.
                <br />
                <span className="text-auth-blue">
                  Right where you need it.
                </span>
              </p>

              <p
                className="mt-xl max-w-full text-base leading-relaxed text-white/80"
                style={{
                  width: 'min(100%, 28rem)',
                }}
              >
                Find your way, stay on schedule, and keep up with everything
                happening on campus.
              </p>

              <div
                className="mt-2xl flex max-w-full items-center gap-md rounded-2xl border border-white/10 bg-auth-bg/85 px-lg py-md backdrop-blur-sm"
                style={{
                  width: 'min(100%, 28rem)',
                }}
              >
                <span className="grid size-6xl shrink-0 place-items-center rounded-xl bg-auth-blue text-auth-ink">
                  <Navigation
                    aria-hidden="true"
                    className="size-xl"
                  />
                </span>
                <span className="grid flex-1 gap-3xs">
                  <span className="text-tiny text-auth-muted">Walking to</span>
                  <strong className="text-sm font-semibold text-white">
                    Engineering Complex
                  </strong>
                </span>
                <span className="text-xs font-semibold text-auth-blue">
                  6 min
                </span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <section className="flex min-h-svh flex-col bg-auth-bg">
        <div className="flex items-center justify-between px-2xl pt-2xl auth:px-5xl auth:pt-5xl">
          <Link
            aria-label="Catlas home"
            className="inline-flex items-center gap-sm text-lg font-semibold text-auth-text auth:hidden"
            href="/"
          >
            <span className="block size-5xl shrink-0 overflow-hidden rounded-lg">
              <CatlasLogo variant="theme" />
            </span>
            <span>Catlas</span>
          </Link>
          <div className="ml-auto auth-theme-toggle">
            <ThemeToggle />
          </div>
        </div>

        <div
          className="mx-auto flex max-w-full min-w-0 flex-1 flex-col justify-start px-2xl py-4xl auth:justify-center auth:px-5xl auth:py-8xl"
          style={{
            width: 'min(calc(100vw - 4rem), 28rem)',
          }}
        >
          <div className="w-full">
            <p className="text-tiny font-bold uppercase tracking-caps text-auth-blue">
              {eyebrow}
            </p>
            <h1
              className="mt-xs text-3xl font-semibold leading-tight tracking-tight text-auth-text auth:text-4xl"
              id={titleId}
            >
              {title}
            </h1>
            {description ? (
              <div className="mt-md text-sm leading-relaxed text-auth-muted [&_strong]:font-semibold [&_strong]:text-auth-text">
                {description}
              </div>
            ) : null}
          </div>

          {activeTab ? (
            <nav
              aria-label="Account access"
              className="mt-2xl grid w-full grid-cols-2 gap-2xs rounded-xl border border-auth-border-strong bg-auth-surface p-2xs"
            >
              <Link
                aria-current={activeTab === 'login' ? 'page' : undefined}
                className={tabClass(activeTab === 'login')}
                href="/login"
              >
                Log in
              </Link>
              <Link
                aria-current={activeTab === 'signup' ? 'page' : undefined}
                className={tabClass(activeTab === 'signup')}
                href="/signup"
              >
                Sign up
              </Link>
            </nav>
          ) : null}

          <div className="mt-2xl w-full">{children}</div>

          <p className="mt-3xl text-center text-tiny leading-relaxed text-auth-muted">
            By continuing, you agree to Catlas{' '}
            <Link
              className="underline decoration-auth-muted/50 underline-offset-2 transition hover:text-auth-text"
              href="/terms-of-service"
            >
              Terms
            </Link>
            {' and '}
            <Link
              className="underline decoration-auth-muted/50 underline-offset-2 transition hover:text-auth-text"
              href="/privacy-policy"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </section>
    </main>
  );
}
