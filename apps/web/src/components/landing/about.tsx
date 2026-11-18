import {
  GraduationCap,
  MapPin,
} from 'lucide-react';
import {
  RevealItem,
} from '@/components/landing/reveal';

export function About() {
  return (
    <section
      className="audience-section"
      id="about"
    >
      <div className="audience-heading">
        <span className="eyebrow">ONE CAMPUS, MANY DESTINATIONS</span>
        <h2>
          A clearer campus day <em>for everyone.</em>
        </h2>
        <p>
          Whether you study here or are visiting, Catlas helps you find the
          places your school has mapped for you.
        </p>
      </div>

      <div className="audience-grid">
        <RevealItem
          className="audience-reveal"
          delay={0.08}
        >
          <article className="audience-card student-audience">
            <span className="audience-icon">
              <GraduationCap
                aria-hidden="true"
                size={20}
              />
            </span>
            <span className="audience-label">FOR STUDENTS</span>
            <h3>Find your next class. Keep up with changes.</h3>
            <p>
              Search buildings and rooms, follow a walking route, and see
              class updates and assignment details for your department and
              level.
            </p>
          </article>
        </RevealItem>

        <RevealItem
          className="audience-reveal"
          delay={0.22}
        >
          <article className="audience-card visitor-audience">
            <span className="audience-icon">
              <MapPin
                aria-hidden="true"
                size={20}
              />
            </span>
            <span className="audience-label">FOR VISITORS</span>
            <h3>Arrive knowing where you are going.</h3>
            <p>
              Browse the locations your school has opened to visitors and get
              directions without creating an account.
            </p>
          </article>
        </RevealItem>
      </div>
    </section>
  );
}
