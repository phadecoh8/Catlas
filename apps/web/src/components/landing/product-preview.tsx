import {
  ArrowRight,
  BellRing,
  MapPinned,
} from 'lucide-react';
import {
  RevealItem,
} from '@/components/landing/reveal';
import {
  ScrollLink,
} from '@/components/landing/scroll-link';

export function ProductPreview() {
  return (
    <section className="feature-section" id="discover">
      <RevealItem
        className="feature-visual-reveal"
        delay={0.05}
      >
        <div
          aria-label="Illustrative Catlas search and place details"
          className="product-preview"
          role="img"
        >
          <div className="preview-topline">
            <span className="preview-brand-dot" />
            <span>EXPLORE YOUR CAMPUS</span>
            <span className="preview-demo-label">PRODUCT PREVIEW</span>
          </div>

          <div className="preview-search">
            <MapPinned aria-hidden="true" size={18} />
            <span>Search buildings, rooms and places</span>
          </div>

          <div className="preview-result">
            <span className="preview-result-icon">
              <MapPinned aria-hidden="true" size={21} />
            </span>
            <span className="preview-result-copy">
              <strong>Campus location</strong>
              <small>Building details and places inside</small>
            </span>
          </div>

          <div className="preview-detail">
            <div className="preview-detail-title">
              <span className="preview-detail-icon">
                <BellRing aria-hidden="true" size={17} />
              </span>
              <span>
                <small>CLASS UPDATE</small>
                <strong>For your department and level</strong>
              </span>
            </div>
            <div
              aria-hidden="true"
              className="preview-detail-lines"
            >
              <span />
              <span />
              <span />
            </div>
          </div>
        </div>
      </RevealItem>

      <RevealItem
        className="feature-copy-reveal"
        delay={0.16}
      >
        <div className="feature-copy">
          <span className="eyebrow">MORE THAN DIRECTIONS</span>
          <h2>
            Campus details and class updates,
            <br />
            <em>together in one place.</em>
          </h2>
          <p>
            Catlas shows the places your school has mapped and the class
            updates that matter to you, so nothing is missed.
          </p>
          <ul className="feature-points">
            <li>
              <span className="point-icon">
                <MapPinned
                  aria-hidden="true"
                  size={16}
                />
              </span>
              <span className="point-copy">
                <strong>Place information</strong>
                <span>
                  Building photos, offices and rooms before you set out.
                </span>
              </span>
            </li>
            <li>
              <span className="point-icon">
                <BellRing
                  aria-hidden="true"
                  size={16}
                />
              </span>
              <span className="point-copy">
                <strong>Classroom updates</strong>
                <span>
                  Class changes and deadlines for your department and level.
                </span>
              </span>
            </li>
          </ul>
          <ScrollLink
            className="feature-link"
            targetId="how-it-works"
          >
            See how Catlas works
            <ArrowRight aria-hidden="true" size={17} />
          </ScrollLink>
        </div>
      </RevealItem>
    </section>
  );
}
