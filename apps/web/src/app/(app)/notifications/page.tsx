import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  NotificationsContent,
} from '@/components/notifications/notifications-content';

export const dynamic = 'force-dynamic';

export default function NotificationsPage() {
  return (
    <main className="app-screen information-screen notifications-page">
      <div className="detail-page-title">
        <AppBackLink
          href="/home"
          label="Back to home"
        />
        <h1>Notifications</h1>
      </div>

      <NotificationsContent />
    </main>
  );
}
