import {
  VerifyEmailForm,
} from '@/components/auth/verify-email-form';

function firstValue(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  return (
    <VerifyEmailForm
      initialCode={firstValue(params.code).trim()}
      initialEmail={firstValue(params.email).trim()}
      initialTokenHash={firstValue(params.token_hash).trim()}
    />
  );
}
