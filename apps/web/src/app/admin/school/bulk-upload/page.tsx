import {
  BulkUploadManager,
} from '@/components/admin/bulk-upload-manager';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SchoolBulkUploadPage() {
  const {
    previewMode,
  } = await requireAdminPage(['school']);

  return <BulkUploadManager previewMode={previewMode} />;
}
