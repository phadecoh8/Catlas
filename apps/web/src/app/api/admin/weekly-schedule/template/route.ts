import {
  requireGovernorApi,
} from '@/lib/admin/content-route';
import {
  buildWeeklyScheduleTemplate,
} from '@/lib/admin/weekly-schedule';

export const dynamic = 'force-dynamic';

export async function GET() {
  const access = await requireGovernorApi();

  if (!access.ok) {
    return access.response;
  }

  return new Response(buildWeeklyScheduleTemplate(), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition':
        'attachment; filename="catlas-weekly-class-schedule-template.csv"',
      'Cache-Control': 'no-store',
    },
  });
}
