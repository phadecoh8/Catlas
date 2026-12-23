import {
  HappyCat,
} from '@/components/cats/happy-cat';
import {
  IndoorList,
} from '@/components/location/indoor-list';
import type {
  StudentIndoorPlace,
  StudentLocation,
} from '@/lib/student/place-data';

export const ARRIVAL_MESSAGE =
  'Congratulations, you have reached your final destination.';

export function ArrivalMessage({
  buildingName,
  locations,
  indoorPlaces,
}: {
  buildingName: string;
  locations: StudentLocation[];
  indoorPlaces: StudentIndoorPlace[];
}) {
  const hasIndoorOptions = locations.length > 0
    || indoorPlaces.length > 0;

  return (
    <section
      aria-live="polite"
      className="arrival-message"
    >
      <HappyCat
        className="arrival-cat"
        size={120}
      />
      <h2>{ARRIVAL_MESSAGE}</h2>
      {hasIndoorOptions ? (
        <div className="arrival-indoor-options">
          <h3>Choose where to go inside {buildingName}</h3>
          <IndoorList
            indoorPlaces={indoorPlaces}
            locations={locations}
          />
        </div>
      ) : (
        <p>
          No indoor rooms or offices have been added for this building yet.
        </p>
      )}
    </section>
  );
}
