import type {
  Metadata,
} from 'next';
import {
  NewsletterResultPage,
} from '@/components/newsletter/newsletter-result-page';

export const metadata: Metadata = {
  title: 'Newsletter unsubscribe | Catlas',
  description:
    'Manage your Catlas newsletter subscription.',
};

const messages: Record<
  string,
  {
    title: string;
    message: string;
  }
> = {
  success: {
    title: 'You have been unsubscribed',
    message:
      'This email address will no longer receive Catlas newsletter updates. ' +
      'You can subscribe again from the newsletter form on the home page at ' +
      'any time.',
  },
  invalid: {
    title: 'Unsubscribe link invalid',
    message:
      'This unsubscribe link is not valid. Open the unsubscribe link from ' +
      'your latest Catlas newsletter email, or contact us through the Help ' +
      'and Feedback options in the app.',
  },
  missing: {
    title: 'Unsubscribe link missing',
    message:
      'Open the unsubscribe link from your latest Catlas newsletter email to ' +
      'stop receiving newsletter updates.',
  },
  unavailable: {
    title: 'Unsubscribe unavailable',
    message:
      'We could not update your subscription right now. Please try the link ' +
      'again in a moment.',
  },
};

export default async function NewsletterUnsubscribedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawStatus = params.status;
  const status = typeof rawStatus === 'string' ? rawStatus : '';
  const result = messages[status] ?? messages.invalid;

  return (
    <NewsletterResultPage
      eyebrow="NEWSLETTER"
      message={result.message}
      title={result.title}
    />
  );
}
