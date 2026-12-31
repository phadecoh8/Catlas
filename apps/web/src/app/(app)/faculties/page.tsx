import {
  FacultyDirectory,
} from '@/components/location/faculty-directory';
import {
  getSession,
} from '@/lib/auth/session';

export default async function FacultiesPage() {
  const session = await getSession();

  return (
    <FacultyDirectory
      facultyId={session?.user.facultyId ?? null}
    />
  );
}
