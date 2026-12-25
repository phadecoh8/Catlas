import type {
  Metadata,
} from 'next';
import {
  NewsletterResultPage,
} from '@/components/newsletter/newsletter-result-page';

export const metadata: Metadata = {
  title: 'Newsletter subscription | Catlas',
  description:
    'Confirm your Catlas newsletter subscription.',
};

const messages: Record<
  string,
  {
    title: string;
    message: string;
  }
> = {
  success: {
    title: 'Subscription confirmed',
    message:
      'Your email address is confirmed. You will now receive Catlas ' +
      'newsletter updates, and you can unsubscribe at any time using the ' +
      'link in each email.',
  },
  already: {
    title: 'Already confirmed',
    message:
      'This email address is already confirmed for the Catlas newsletter. ' +
      'There is nothing else you need to do.',
  },
  invalid: {
    title: 'Confirmation link invalid',
    message:
      'This confirmation link is not valid or has already been used. Enter ' +
      'your email address in the newsletter form on the home page to request ' +
      'a new confirmation email.',
  },
  missing: {
    title: 'Confirmation link missing',
    message:
      'Open the confirmation link from your newsletter email to confirm your ' +
      'subscription.',
  },
  unavailable: {
    title: 'Confirmation unavailable',
    message:
      'We could not confirm your subscription right now. Please try the link ' +
      'again in a moment.',
  },
};

export default async function NewsletterConfirmedPage({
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
