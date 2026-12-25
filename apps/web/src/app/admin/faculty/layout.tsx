import {
  requireAdminPage,
} from '@/lib/auth/guard';

export default async function FacultyAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAdminPage(['faculty']);

  return children;
}
