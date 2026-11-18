import {
  Sparkles,
} from 'lucide-react';
import {
  RevealItem,
} from '@/components/landing/reveal';

// Facts only: three steps, 2D maps, and the documented pilot campus.
const stats = [
  {
    value: '3',
    label: 'Steps to any destination',
  },
  {
    value: '2D',
    label: 'Walking routes, easy on data',
  },
  {
    value: '1',
    label: 'Pilot campus: FUOYE Ikole',
  },
];

export function StatsStrip() {
  return (
    <section
      aria-label="Catlas at a glance"
      className="stats-section"
    >
      <RevealItem
        className="stats-card-reveal"
        delay={0.05}
      >
        <div className="stats-card">
          <span className="stats-card-icon">
            <Sparkles
              aria-hidden="true"
              size={18}
            />
          </span>
          <strong>Students and visitors</strong>
          <small>Built for African campuses</small>
        </div>
      </RevealItem>
      {stats.map((stat, index) => (
        <RevealItem
          className="stat-reveal"
          delay={0.12 + index * 0.1}
          key={stat.value}
        >
          <div className="stat">
            <span className="stat-value">{stat.value}</span>
            <span className="stat-label">{stat.label}</span>
          </div>
        </RevealItem>
      ))}
    </section>
  );
}
