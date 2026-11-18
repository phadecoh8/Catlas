import {
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';

import {
  About,
} from '@/components/landing/about';
import {
  Faq,
} from '@/components/landing/faq';
import {
  Hero,
} from '@/components/landing/hero';
import {
  HowItWorks,
} from '@/components/landing/how-it-works';
import {
  LandingFooter,
} from '@/components/landing/landing-footer';
import {
  LandingHeader,
} from '@/components/landing/landing-header';
import {
  ProductPreview,
} from '@/components/landing/product-preview';
import {
  Reveal,
} from '@/components/landing/reveal';
import {
  StatsStrip,
} from '@/components/landing/stats-strip';

export function LandingPage() {
  return (
    <main className="landing-page">
      <LandingHeader />
      <Reveal>
        <Hero />
      </Reveal>

      <StatsStrip />

      <Reveal>
        <ProductPreview />
      </Reveal>

      <Reveal>
        <HowItWorks />
      </Reveal>

      <Reveal>
        <About />
      </Reveal>

      <Reveal>
        <Faq />
      </Reveal>

      <Reveal>
        <section
          className="join-section"
          id="join"
        >
          <span className="eyebrow">THE JOURNEY STARTS HERE</span>
          <h2>
            Your campus is waiting.
            <br />
            <em>Let&apos;s find it together.</em>
          </h2>
          <p>Get updates as Catlas gets ready to guide you around campus.</p>
          <Link
            className="button join-button"
            href="/join"
          >
            Request early access
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
          <span className="join-note">
            <ShieldCheck size={14} />
            No spam. Just the occasional campus update.
          </span>
        </section>
      </Reveal>

      <LandingFooter />
    </main>
  );
}
