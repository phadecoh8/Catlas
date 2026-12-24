import Link from 'next/link';
import {
  ArrowLeft,
} from 'lucide-react';
import {
  FeedbackForm,
} from '@/components/feedback/feedback-form';

export default function FeedbackPage() {
  return (
    <main className="app-screen information-screen feedback-screen">
      <div className="detail-page-title">
        <Link aria-label="Back to settings" href="/settings">
          <ArrowLeft aria-hidden="true" />
        </Link>
        <h1>Feedback</h1>
      </div>

      <p className="feedback-recipient">
        Your feedback goes to your HOD, Dean, School and the Catlas founder
      </p>
      <p className="feedback-description">
        Help make campus life better. Tell us what is working and what could
        improve.
      </p>

      <FeedbackForm />
    </main>
  );
}
