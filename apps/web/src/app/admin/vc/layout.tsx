import {
  requireAdminPage,
} from '@/lib/auth/guard';

export default async function ViceChancellorAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAdminPage(['vc']);

  return children;
}
