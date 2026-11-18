import {
  RevealItem,
} from '@/components/landing/reveal';

const steps = [
  {
    number: '01',
    title: 'Search',
    description: 'Look up a building, room or campus landmark.',
  },
  {
    number: '02',
    title: 'See inside',
    description: 'Check the building details and what is mapped there.',
  },
  {
    number: '03',
    title: 'Find your way',
    description: 'Follow the 2D walking route to your destination.',
  },
];

export function HowItWorks() {
  return (
    <section
      className="steps-section"
      id="how-it-works"
    >
      <div className="section-heading">
        <span className="eyebrow">HOW IT WORKS</span>
        <h2>
          From &quot;where is it?&quot; to <em>on your way.</em>
        </h2>
      </div>

      <div className="steps-grid">
        {steps.map((step, index) => (
          <RevealItem
            className="step-reveal"
            delay={index * 0.12}
            key={step.number}
          >
            <article className="step-card">
              <span className="step-number">{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          </RevealItem>
        ))}
      </div>
    </section>
  );
}
