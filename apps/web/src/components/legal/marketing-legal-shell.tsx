import {
  ArrowLeft,
} from 'lucide-react';
import {
  LandingFooter,
} from '@/components/landing/landing-footer';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  ThemeToggle,
} from '@/components/layout/theme-toggle';

type MarketingLegalShellProps = {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
};

export function MarketingLegalShell({
  eyebrow,
  title,
  children,
}: MarketingLegalShellProps) {
  return (
    <main className="landing-page">
      <header className="site-header">
        <a
          aria-label="Catlas home"
          className="brand"
          href="/"
        >
          <span className="brand-mark"><CatlasLogo /></span>
          <span>
            Catlas<span className="brand-period">.</span>
          </span>
        </a>

        <div className="header-actions">
          <ThemeToggle />
          <a
            className="text-link join-back-link"
            href="/"
          >
            <ArrowLeft size={15} />
            Back to home
          </a>
        </div>
      </header>

      <section className="join-page-section legal-page-section">
        <div className="join-form-card legal-page-card">
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          {children}
        </div>
      </section>

      <LandingFooter />
    </main>
  );
}
