import {
  Clock3,
  Users,
} from 'lucide-react';
import type {
  StudentPlace,
} from '@/lib/student/place-data';
import {
  placeDetails,
} from '@/lib/student/place-data';

export function LocationCard({
  place,
}: {
  place: StudentPlace;
}) {
  const hasStatus = Boolean(place.openingHours)
    || place.visitorAccessible;

  return (
    <section className="location-card">
      {place.photoUrl ? (
        <img
          alt={`Photo of ${place.name}`}
          className="building-photo"
          src={place.photoUrl}
        />
      ) : (
        <div
          aria-label="No building photo added yet"
          className="building-photo-placeholder"
          role="img"
        />
      )}
      <div className="building-summary">
        <h2>{place.name}</h2>
        <p className="building-meta">{placeDetails(place)}</p>
        {hasStatus ? (
          <div className="building-status-row">
            {place.openingHours ? (
              <span className="detail-pill">
                <Clock3 aria-hidden="true" />
                {place.openingHours}
              </span>
            ) : null}
            {place.visitorAccessible ? (
              <span className="detail-pill">
                <Users aria-hidden="true" />
                Visitor accessible
              </span>
            ) : null}
          </div>
        ) : null}
        {place.description ? (
          <p className="building-description">{place.description}</p>
        ) : null}
      </div>
    </section>
  );
}
