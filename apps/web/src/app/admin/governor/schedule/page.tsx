import {
  WeeklyScheduleManager,
} from '@/components/admin/weekly-schedule-manager';
import {
  requireAdminPage,
} from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function GovernorSchedulePage() {
  const {
    previewMode,
  } = await requireAdminPage([
    'class_governor',
  ]);

  return <WeeklyScheduleManager previewMode={previewMode} />;
}
