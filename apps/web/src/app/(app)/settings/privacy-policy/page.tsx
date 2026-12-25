import {
  PrivacyPolicyContent,
} from '@/components/legal/legal-content';
import {
  AppBackLink,
} from '@/components/layout/back-link';

export default function PrivacyPolicyPage() {
  return (
    <main className="app-screen information-screen legal-app-screen">
      <div className="detail-page-title">
        <AppBackLink
          href="/settings"
          label="Back to settings"
        />
        <h1>Privacy policy</h1>
      </div>
      <div className="legal-app-body">
        <PrivacyPolicyContent />
      </div>
    </main>
  );
}
