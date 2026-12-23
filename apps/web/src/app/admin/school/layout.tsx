import {
  requireAdminPage,
} from '@/lib/auth/guard';

export default async function SchoolAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAdminPage(['school']);

  return children;
}
