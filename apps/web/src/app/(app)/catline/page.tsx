import {
  getSession,
} from '@/lib/auth/session';
import {
  CatlineWorkspace,
} from '@/components/assistant/catline-workspace';
import {
  StudentPageFrame,
} from '@/components/layout/student-page-frame';

export default async function CatlinePage() {
  const session = await getSession();
  const userName = session?.user.name?.trim() || 'Guest';

  return (
    <StudentPageFrame route="catline">
      <main className="app-screen catline-screen">
        <CatlineWorkspace userName={userName} />
      </main>
    </StudentPageFrame>
  );
}
