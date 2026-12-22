import {
  requireAdminPage,
} from '@/lib/auth/guard';

export default async function DepartmentAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAdminPage(['hod', 'committee']);

  return children;
}
