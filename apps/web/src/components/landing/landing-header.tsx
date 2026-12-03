import Image from 'next/image';
import Link from 'next/link';

import {
  ScrollLink,
} from '@/components/landing/scroll-link';

export function LandingHeader() {
  return (
    <header className="site-header">
      <div className="header-start">
        <ScrollLink
          aria-label="Catlas home"
          className="brand"
          targetId="top"
        >
          <Image
            alt=""
            className="brand-mark"
            height={42}
            src="/logo-light.png"
            width={42}
          />
          <span>
            Catlas<span className="brand-period">.</span>
          </span>
        </ScrollLink>

        <nav
          aria-label="Main navigation"
          className="header-links"
        >
          <ScrollLink targetId="discover">
            Explore
          </ScrollLink>
          <ScrollLink targetId="how-it-works">
            How it works
          </ScrollLink>
          <ScrollLink targetId="about">
            About
          </ScrollLink>
          <ScrollLink targetId="faq">
            FAQ
          </ScrollLink>
        </nav>
      </div>

      <div className="header-actions">
        <Link
          className="button button-small"
          href="/join"
        >
          Join the waitlist
        </Link>
      </div>
    </header>
  );
}
