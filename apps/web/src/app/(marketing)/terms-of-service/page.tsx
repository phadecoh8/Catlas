import type {
  Metadata,
} from 'next';
import {
  TermsOfServiceContent,
} from '@/components/legal/legal-content';
import {
  MarketingLegalShell,
} from '@/components/legal/marketing-legal-shell';

export const metadata: Metadata = {
  title: 'Terms of Service | Catlas',
  description:
    'The terms that govern use of the Catlas website, student app and dashboards.',
};

export default function TermsOfServicePage() {
  return (
    <MarketingLegalShell
      eyebrow="LEGAL"
      title="Terms of Service"
    >
      <div className="legal-page-body">
        <TermsOfServiceContent />
      </div>
    </MarketingLegalShell>
  );
}
