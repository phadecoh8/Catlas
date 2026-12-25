import {
  TermsOfServiceContent,
} from '@/components/legal/legal-content';
import {
  AppBackLink,
} from '@/components/layout/back-link';

export default function TermsOfServicePage() {
  return (
    <main className="app-screen information-screen legal-app-screen">
      <div className="detail-page-title">
        <AppBackLink
          href="/settings"
          label="Back to settings"
        />
        <h1>Terms of service</h1>
      </div>
      <div className="legal-app-body">
        <TermsOfServiceContent />
      </div>
    </main>
  );
}
