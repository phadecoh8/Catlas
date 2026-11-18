import {
  ArrowDown,
  ArrowRight,
  Sparkle,
} from 'lucide-react';
import Link from 'next/link';
import {
  MapAnimation,
} from '@/components/landing/map-animation';
import {
  ScrollLink,
} from '@/components/landing/scroll-link';

export function Hero() {
  return (
    <section className="hero-section" id="top">
      <div className="hero-content">
        <span className="eyebrow">YOUR CAMPUS, MADE EASIER</span>
        <h1>
          Know where to go.
          <br />
          <em>Get there with Catlas.</em>
        </h1>
        <p className="hero-copy">
          Find campus places, see what is inside each building, and follow a
          clear walking route to your destination.
        </p>
        <div className="hero-actions">
          <Link
            className="button"
            href="/join"
          >
            Join the waitlist
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
          <ScrollLink
            className="text-link"
            targetId="how-it-works"
          >
            <span className="play-dot">
              <ArrowDown size={14} />
            </span>
            See how it works
          </ScrollLink>
        </div>
      </div>

      <div className="hero-visual">
        <Sparkle
          aria-hidden="true"
          className="hero-sparkle"
          size={26}
        />
        <MapAnimation />
      </div>
    </section>
  );
}
