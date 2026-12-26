import {
  GuestPage,
} from '@/components/guest/guest-page';

function firstValue(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

export default async function GuestRoute({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  return (
    <GuestPage initialSchoolId={firstValue(params.school).trim()} />
  );
}
