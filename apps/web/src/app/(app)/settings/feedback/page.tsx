import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  FeedbackForm,
} from '@/components/feedback/feedback-form';

export default function FeedbackPage() {
  return (
    <main className="app-screen information-screen feedback-screen">
      <div className="detail-page-title">
        <AppBackLink
          href="/settings"
          label="Back to settings"
        />
        <h1>Feedback</h1>
      </div>

      <p className="feedback-recipient">
        Your feedback goes to your HOD, Faculty, School and the Catlas founder
      </p>
      <p className="feedback-description">
        Help make campus life better. Tell us what is working and what could
        improve.
      </p>

      <FeedbackForm />
    </main>
  );
}
