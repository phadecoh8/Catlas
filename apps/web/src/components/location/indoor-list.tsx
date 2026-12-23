import Link from 'next/link';
import {
  ChevronRight,
} from 'lucide-react';
import type {
  StudentIndoorPlace,
  StudentLocation,
} from '@/lib/student/place-data';
import {
  placeIconFor,
} from './place-icon';

function locationDetails(location: StudentLocation): string {
  const parts = [
    location.category,
    location.description,
  ].filter((part) => {
    return part.trim().length > 0;
  });

  return parts.join(' · ') || 'Campus place';
}

function indoorDetails(place: StudentIndoorPlace): string {
  const parts = [
    place.floor,
    place.type,
    place.description,
  ].filter((part) => {
    return part.trim().length > 0;
  });

  return parts.join(' · ') || 'Indoor place';
}

export function IndoorList({
  locations,
  indoorPlaces,
}: {
  locations: StudentLocation[];
  indoorPlaces: StudentIndoorPlace[];
}) {
  if (locations.length === 0 && indoorPlaces.length === 0) {
    return (
      <p className="inside-empty">
        No rooms, offices or indoor places have been added here yet.
      </p>
    );
  }

  return (
    <div className="inside-place-list">
      {locations.map((location) => {
        const {
          Icon, tone,
        } = placeIconFor(
          `${location.category} ${location.name}`,
        );

        return (
          <Link
            className="inside-place-row"
            href={`/location/${location.id}`}
            key={`location-${location.id}`}
          >
            <span className={`place-icon ${tone}`}>
              <Icon aria-hidden="true" />
            </span>
            <span className="place-copy">
              <strong>{location.name}</strong>
              <span>{locationDetails(location)}</span>
            </span>
            <ChevronRight aria-hidden="true" />
          </Link>
        );
      })}
      {indoorPlaces.map((indoorPlace) => {
        const {
          Icon, tone,
        } = placeIconFor(
          `${indoorPlace.type} ${indoorPlace.name}`,
        );

        return (
          <div
            className="inside-place-row"
            key={`indoor-${indoorPlace.id}`}
          >
            <span className={`place-icon ${tone}`}>
              <Icon aria-hidden="true" />
            </span>
            <span className="place-copy">
              <strong>{indoorPlace.name}</strong>
              <span>{indoorDetails(indoorPlace)}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
