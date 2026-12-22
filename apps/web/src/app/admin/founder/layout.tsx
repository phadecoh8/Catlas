import {
  requireAdminPage,
} from '@/lib/auth/guard';

export default async function FounderAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAdminPage(['founder']);

  return children;
}
