import {
  ResetPasswordForm,
} from '@/components/auth/reset-password-form';

function firstValue(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  return (
    <ResetPasswordForm
      initialCode={firstValue(params.code).trim()}
      initialEmail={firstValue(params.email).trim()}
      initialTokenHash={firstValue(params.token_hash).trim()}
    />
  );
}
