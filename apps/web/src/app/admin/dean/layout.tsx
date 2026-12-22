import {
  requireAdminPage,
} from '@/lib/auth/guard';

export default async function DeanAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAdminPage(['dean']);

  return children;
}
