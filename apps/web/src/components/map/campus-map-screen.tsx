'use client';

import {
  useEffect,
  useMemo,
  useState,
} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  StudentPageFrame,
} from '@/components/layout/student-page-frame';
import {
  Clock3,
  MapPin,
  X,
} from 'lucide-react';
import {
  useGeolocation,
} from '@/hooks/use-geolocation';
import {
  useLowData,
} from '@/hooks/use-low-data';
import {
  buildCampusPins,
} from '@/lib/student/campus-map';
import {
  placeDetails,
  type StudentPlace,
} from '@/lib/student/place-data';
import {
  CampusLocationStatus,
} from './campus-location-status';

const CampusMapView = dynamic(
  () => import('@/components/map/campus-map-view')
    .then((module) => module.CampusMapView),
  {
    ssr: false,
    loading: () => {
      return (
        <div
          className="map-frame map-frame-loading"
          role="status"
        >
          <p className="map-loading">Loading map...</p>
        </div>
      );
    },
  },
);

type CampusMapScreenProps = {
  places: readonly StudentPlace[];
  placesUnavailable?: boolean;
};

export function CampusMapScreen({
  places,
  placesUnavailable = false,
}: CampusMapScreenProps) {
  const {
    lowData,
  } = useLowData();
  const [isClientReady, setIsClientReady] = useState(false);
  const [mapUnlocked, setMapUnlocked] = useState(false);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const pins = useMemo(() => {
    return buildCampusPins(places);
  }, [places]);

  useEffect(() => {
    setIsClientReady(true);
  }, []);

  const mapActive = isClientReady && (!lowData || mapUnlocked);
  const geo = useGeolocation(mapActive);
  const selectedPlace = selectedPlaceId
    ? places.find((place) => {
      return place.id === selectedPlaceId;
    }) ?? null
    : null;
  const selectedPin = selectedPlace
    ? pins.find((pin) => {
      return pin.placeIds.includes(selectedPlace.id);
    }) ?? null
    : null;
  const relatedPlaces = selectedPin
    ? selectedPin.placeIds
      .filter((placeId) => {
        return placeId !== selectedPlace?.id;
      })
      .map((placeId) => {
        return places.find((place) => {
          return place.id === placeId;
        }) ?? null;
      })
      .filter((place): place is StudentPlace => {
        return place !== null;
      })
    : [];
  const userLocation = geo.status === 'ready' ? geo.point : null;
  const userAccuracy = userLocation?.accuracy ?? null;

  return (
    <StudentPageFrame route="map">
      <main className="app-screen campus-map-screen">
        <p className="page-kicker">YOUR CAMPUS, AT A GLANCE</p>
        <div className="map-page-heading">
          <div>
            <h1>Campus map</h1>
            <p className="campus-map-intro">
              Explore campus places. Tap a pin to view its details.
            </p>
          </div>
          <span aria-hidden="true" className="map-page-heading-icon">
            <MapPin />
          </span>
        </div>

        {placesUnavailable ? (
          <section className="location-state" role="alert">
            <h2>Campus map unavailable</h2>
            <p>
              Campus places are unavailable right now. Try again shortly.
            </p>
          </section>
        ) : null}

        {!placesUnavailable && places.length === 0 ? (
          <section className="location-state">
            <h2>No campus places yet</h2>
            <p>Your school has not added campus places yet.</p>
            <Link className="outline-action" href="/search">
              FIND A PLACE
            </Link>
          </section>
        ) : null}

        {!placesUnavailable
        && places.length > 0
        && pins.length === 0 ? (
            <section className="location-state">
              <h2>Campus coordinates not added yet</h2>
              <p>
                Campus places do not have map coordinates yet, so they cannot
                be shown on the map.
              </p>
              <Link className="outline-action" href="/search">
                FIND A PLACE
              </Link>
            </section>
          ) : null}

        {!placesUnavailable && pins.length > 0 ? (
          <>
            {!isClientReady ? (
              <div
                className="map-frame map-frame-loading"
                role="status"
              >
                <p className="map-loading">Loading map...</p>
              </div>
            ) : null}

            {isClientReady && !mapActive ? (
              <section className="campus-map-gate">
                <MapPin aria-hidden="true" />
                <h2>Low data mode is on</h2>
                <p>
                  Maps use more data, so the map only loads after you tap the
                  button.
                </p>
                <button
                  className="outline-action"
                  onClick={() => setMapUnlocked(true)}
                  type="button"
                >
                  LOAD MAP
                </button>
              </section>
            ) : null}

            {mapActive ? (
              <>
                <CampusMapView
                  onSelectPin={setSelectedPlaceId}
                  pins={pins}
                  selectedPinId={selectedPlace?.id ?? null}
                  userAccuracy={userAccuracy}
                  userLocation={userLocation}
                />
                <CampusLocationStatus
                  isWeak={geo.isWeak}
                  onRetry={geo.retry}
                  status={geo.status}
                />
              </>
            ) : null}

            {selectedPlace ? (
              <section
                aria-label="Selected place details"
                className="map-bottom-sheet campus-map-sheet"
              >
                <span
                  aria-hidden="true"
                  className="map-sheet-handle"
                />
                <div className="map-sheet-heading">
                  <div>
                    <h2>{selectedPlace.name}</h2>
                    <p className="map-sheet-place">
                      {placeDetails(selectedPlace)}
                    </p>
                  </div>
                  <button
                    aria-label="Close place details"
                    className="campus-map-sheet-close"
                    onClick={() => setSelectedPlaceId(null)}
                    type="button"
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>
                {relatedPlaces.length > 0 ? (
                  <div className="campus-map-related">
                    <p>Also at this point</p>
                    <div>
                      {relatedPlaces.map((place) => {
                        return (
                          <button
                            key={place.id}
                            onClick={() => setSelectedPlaceId(place.id)}
                            type="button"
                          >
                            {place.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
                {selectedPlace.openingHours ? (
                  <p className="map-sheet-hours">
                    <Clock3 aria-hidden="true" />
                    <span>{selectedPlace.openingHours}</span>
                  </p>
                ) : null}
                {selectedPlace.description ? (
                  <p className="campus-map-sheet-description">
                    {selectedPlace.description}
                  </p>
                ) : null}
                <Link
                  className="primary-action"
                  href={`/location/${selectedPlace.id}`}
                >
                  Go to Details
                </Link>
              </section>
            ) : null}
          </>
        ) : null}
      </main>
    </StudentPageFrame>
  );
}
