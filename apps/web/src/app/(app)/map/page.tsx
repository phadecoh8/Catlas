import {
  CampusMapScreen,
} from '@/components/map/campus-map-screen';
import {
  getSession,
} from '@/lib/auth/session';
import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';
import type {
  StudentPlace,
} from '@/lib/student/place-data';
import {
  loadStudentPlaces,
  studentPlacesFromData,
} from '@/lib/student/places';

export const dynamic = 'force-dynamic';

export default async function MapPage() {
  const session = await getSession();
  const config = getSupabaseAdminConfig();
  const user = session?.user.role === 'student'
    ? session.user
    : null;
  const schoolId = user?.schoolId ?? null;
  let places: StudentPlace[] = [];
  let placesUnavailable = false;

  if (config && schoolId && user) {
    const result = await loadStudentPlaces(config, schoolId);

    if (result.ok) {
      places = studentPlacesFromData(result.data);
    } else {
      placesUnavailable = true;
    }
  }

  return (
    <CampusMapScreen
      places={places}
      placesUnavailable={placesUnavailable}
    />
  );
}
