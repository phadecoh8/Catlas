import {
  requireAdminPage,
} from '@/lib/auth/guard';

export default async function ClassGovernorAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAdminPage(['class_governor']);

  return children;
}
