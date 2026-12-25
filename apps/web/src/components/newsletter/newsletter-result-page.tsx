import {
  ArrowLeft,
} from 'lucide-react';
import Link from 'next/link';
import {
  LandingFooter,
} from '@/components/landing/landing-footer';
import {
  CatlasLogo,
} from '@/components/layout/logo';
import {
  ThemeToggle,
} from '@/components/layout/theme-toggle';

type NewsletterResultPageProps = {
  eyebrow: string;
  title: string;
  message: string;
};

export function NewsletterResultPage({
  eyebrow,
  title,
  message,
}: NewsletterResultPageProps) {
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

      <section className="join-page-section">
        <div className="join-form-card">
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p className="join-card-intro">{message}</p>
          <Link
            className="button waitlist-submit inline-flex items-center justify-center"
            href="/"
          >
            Return to Catlas
          </Link>
        </div>
      </section>

      <LandingFooter />
    </main>
  );
}
