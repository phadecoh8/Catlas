import type {
  Metadata,
} from 'next';
import {
  PrivacyPolicyContent,
} from '@/components/legal/legal-content';
import {
  MarketingLegalShell,
} from '@/components/legal/marketing-legal-shell';

export const metadata: Metadata = {
  title: 'Privacy Policy | Catlas',
  description:
    'How Catlas collects, uses, stores and protects personal information.',
};

export default function PrivacyPolicyPage() {
  return (
    <MarketingLegalShell
      eyebrow="LEGAL"
      title="Privacy Policy"
    >
      <div className="legal-page-body">
        <PrivacyPolicyContent />
      </div>
    </MarketingLegalShell>
  );
}
