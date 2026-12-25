import {
  ArrowUpRight,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import {
  NewsletterForm,
} from '@/components/landing/newsletter-form';
import {
  ScrollLink,
} from '@/components/landing/scroll-link';

// Placeholder destinations until the owner supplies the real profile URLs.
const socialLinks = [
  {
    label: 'Instagram',
    url: 'https://instagram.com',
  },
  {
    label: 'Threads',
    url: 'https://threads.net',
  },
  {
    label: 'LinkedIn',
    url: 'https://linkedin.com',
  },
  {
    label: 'GitHub',
    url: 'https://github.com/phadecoh',
  },
  {
    label: 'X',
    url: 'https://x.com',
  },
];

const portfolioUrl = 'https://phadecoh.vercel.app';

export function LandingFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand-col">
          <a
            aria-label="Catlas home"
            className="brand footer-brand"
            href="/"
          >
            <Image
              alt=""
              className="brand-mark"
              height={30}
              src="/logo-light.png"
              width={30}
            />
            <span>
              Catlas<span className="brand-period">.</span>
            </span>
          </a>
          <p className="footer-tagline">
            Helping you find your way around campus.
          </p>
          <div
            aria-label="Social links"
            className="footer-social"
            role="group"
          >
            {socialLinks.map((social) => (
              <a
                className="footer-social-link"
                href={social.url}
                key={social.label}
                rel="noopener noreferrer"
                target="_blank"
              >
                {social.label}
                <ArrowUpRight aria-hidden="true" size={12} />
              </a>
            ))}
          </div>
        </div>

        <nav
          aria-label="Explore"
          className="footer-column"
        >
          <span className="footer-column-title">Explore</span>
          <ScrollLink targetId="discover">Discover</ScrollLink>
          <ScrollLink targetId="how-it-works">How it works</ScrollLink>
          <ScrollLink targetId="about">About</ScrollLink>
          <ScrollLink targetId="faq">FAQ</ScrollLink>
        </nav>

        <div className="footer-column">
          <span className="footer-column-title">Stay updated</span>
          <Link href="/join">Join the waitlist</Link>
          <small>
            Get newsletter updates as Catlas gets ready to guide you around
            campus.
          </small>
          <NewsletterForm />
        </div>
      </div>

      <div className="footer-bottom">
        <span className="footer-copy">
          &copy; 2026 Catlas. Made for campus life.
        </span>
        <nav
          aria-label="Legal"
          className="footer-legal"
        >
          <Link href="/privacy-policy">Privacy Policy</Link>
          <Link href="/terms-of-service">Terms of Service</Link>
        </nav>
        <a
          className="footer-portfolio"
          href={portfolioUrl}
          rel="noopener noreferrer"
          target="_blank"
        >
          A project by Fadero Joshua
        </a>
      </div>
    </footer>
  );
}
