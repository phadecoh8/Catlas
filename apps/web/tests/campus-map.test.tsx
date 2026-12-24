import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  CampusLocationStatus,
} from '@/components/map/campus-location-status';
import {
  createCampusPin,
} from '@/components/map/campus-pin';
import {
  CAMPUS_REFERENCE_COORDINATE,
} from '@/lib/osm-map';
import {
  buildCampusFitCoordinates,
  buildCampusPins,
  getCampusMapInitialCenter,
  isUserNearCampus,
  validPlaceCoordinate,
} from '@/lib/student/campus-map';
import type {
  StudentPlace,
} from '@/lib/student/place-data';

function place(
  overrides: Partial<StudentPlace> & {
    id: string;
    name: string;
  },
): StudentPlace {
  return {
    kind: 'location',
    category: 'Place',
    description: '',
    photoUrl: null,
    buildingId: 'building-main',
    buildingName: 'Main Building',
    lat: 7.806,
    lng: 5.495,
    openingHours: '',
    visitorAccessible: true,
    ...overrides,
  };
}

const buildingPlace = place({
  id: 'building-main',
  name: 'Main Building',
  kind: 'building',
  category: 'Building',
  lat: 7.806,
  lng: 5.495,
});

const sharedCoordinatePlace = place({
  id: 'location-main-hall',
  name: 'Main Hall',
  kind: 'location',
  lat: 7.806,
  lng: 5.495,
});

const libraryPlace = place({
  id: 'location-library',
  name: 'Central Library',
  lat: 7.807,
  lng: 5.496,
});

describe('campus map helpers', () => {
  it('validates coordinates', () => {
    expect(validPlaceCoordinate({
      lat: null,
      lng: 5.495,
    })).toBeNull();
    expect(validPlaceCoordinate({
      lat: 95,
      lng: 5.495,
    })).toBeNull();
    expect(validPlaceCoordinate({
      lat: 7.806,
      lng: Number.NaN,
    })).toBeNull();
    expect(validPlaceCoordinate({
      lat: 7.806,
      lng: 5.495,
    })).toEqual({
      lat: 7.806,
      lng: 5.495,
    });
  });

  it('groups places sharing a coordinate into one named pin', () => {
    const pins = buildCampusPins([
      sharedCoordinatePlace,
      libraryPlace,
      buildingPlace,
      place({
        id: 'building-main-duplicate',
        name: 'Main Building',
        kind: 'building',
      }),
      place({
        id: 'location-no-coords',
        name: 'No Coords',
        lat: null,
        lng: null,
      }),
      place({
        id: 'location-bad-coords',
        name: 'Bad Coords',
        lat: 120,
        lng: 5.495,
      }),
    ]);

    expect(pins.map((pin) => {
      return pin.name;
    })).toEqual([
      'Main Building',
      'Central Library',
    ]);
    expect(pins[0]?.kind).toBe('building');
    expect(pins[0]?.placeId).toBe('building-main');
    expect(pins[0]?.names).toEqual([
      'Main Building',
      'Main Hall',
    ]);
    expect(pins[0]?.placeIds).toEqual([
      'building-main',
      'building-main-duplicate',
      'location-main-hall',
    ]);
    expect(pins[1]?.placeId).toBe('location-library');
  });

  it('fits nearby users into the map view and ignores far ones', () => {
    const pins = buildCampusPins([
      buildingPlace,
      libraryPlace,
    ]);
    const nearby = {
      lat: 7.8061,
      lng: 5.4951,
    };
    const farAway = {
      lat: 9.0579,
      lng: 7.4951,
    };

    expect(isUserNearCampus(null, pins)).toBe(false);
    expect(isUserNearCampus(nearby, [])).toBe(false);
    expect(isUserNearCampus(nearby, pins)).toBe(true);
    expect(isUserNearCampus(farAway, pins)).toBe(false);
    expect(buildCampusFitCoordinates(pins, nearby)).toEqual([
      {
        lat: 7.806,
        lng: 5.495,
      },
      {
        lat: 7.807,
        lng: 5.496,
      },
      nearby,
    ]);
    expect(buildCampusFitCoordinates(pins, farAway)).toHaveLength(2);
  });

  it(
    'uses the first pin as the initial center and falls back when empty',
    () => {
      expect(getCampusMapInitialCenter([
        {
          id: 'pin-1',
          placeId: 'place-1',
          placeIds: [
            'place-1',
          ],
          name: 'First',
          names: [
            'First',
          ],
          kind: 'location',
          coordinate: {
            lat: 7.81,
            lng: 5.5,
          },
          place: libraryPlace,
        },
      ])).toEqual({
        lat: 7.81,
        lng: 5.5,
      });
      expect(getCampusMapInitialCenter([])).toEqual({
        lat: CAMPUS_REFERENCE_COORDINATE.lat,
        lng: CAMPUS_REFERENCE_COORDINATE.lng,
      });
    },
  );
});

describe('campus pin', () => {
  it('escapes labels and marks the selected pin', () => {
    const divIcon = vi.fn((options: unknown) => {
      return options;
    });
    const leaflet = {
      divIcon,
    } as unknown as typeof import('leaflet');

    const icon = createCampusPin(leaflet, {
      label: 'Main <Hall> & "Annex"',
      kind: 'building',
      selected: true,
    }) as unknown as {
      className: string;
      html: string;
      iconAnchor: [number, number];
      iconSize: [number, number];
    };

    expect(icon.className).toContain('campus-pin-icon');
    expect(icon.className).toContain('campus-pin-building');
    expect(icon.className).toContain('is-selected');
    expect(icon.html).toContain(
      'Main &lt;Hall&gt; &amp; &quot;Annex&quot;',
    );
    expect(icon.html).toContain('campus-pin-label');
    expect(icon.html).not.toContain('<Hall>');
    expect(icon.iconSize).toEqual([
      32,
      40,
    ]);
    expect(icon.iconAnchor).toEqual([
      16,
      38,
    ]);

    const locationIcon = createCampusPin(leaflet, {
      label: '   ',
      kind: 'location',
    }) as unknown as {
      className: string;
      html: string;
    };

    expect(locationIcon.className).toContain('campus-pin-location');
    expect(locationIcon.className).not.toContain('is-selected');
    expect(locationIcon.html).toContain('Campus place');

    const groupedIcon = createCampusPin(leaflet, {
      label: 'Main Building',
      names: [
        'Main Building',
        'Main Hall',
      ],
      kind: 'building',
    }) as unknown as {
      html: string;
    };

    expect(groupedIcon.html).toContain('Main Building');
    expect(groupedIcon.html).toContain('Main Hall');
    expect(groupedIcon.html).toContain(
      'aria-label="Main Building, Main Hall"',
    );
  });
});

describe('campus location status', () => {
  it('stays hidden when a strong position is ready', () => {
    const {
      container,
    } = render(
      <CampusLocationStatus status="ready" />,
    );

    expect(container.firstChild).toBeNull();
  });

  it('shows a weak GPS warning with a retry action', () => {
    const onRetry = vi.fn();

    render(
      <CampusLocationStatus
        isWeak
        onRetry={onRetry}
        status="ready"
      />,
    );

    expect(screen.getByRole('heading', {
      name: 'GPS signal is weak',
    })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {
      name: 'TRY AGAIN',
    }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('announces a location request without a retry button', () => {
    render(
      <CampusLocationStatus status="requesting" />,
    );

    expect(screen.getByRole('status').textContent).toContain(
      'Finding your location',
    );
    expect(screen.queryByRole('button', {
      name: 'TRY AGAIN',
    })).toBeNull();
  });

  it('shows denied, timeout and unavailable states with retry', () => {
    const onRetry = vi.fn();
    const {
      unmount,
    } = render(
      <CampusLocationStatus
        onRetry={onRetry}
        status="denied"
      />,
    );

    expect(screen.getByRole('heading', {
      name: 'Location permission denied',
    })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {
      name: 'TRY AGAIN',
    }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    unmount();

    const timeout = render(
      <CampusLocationStatus status="timeout" />,
    );

    expect(screen.getByRole('heading', {
      name: 'Location request timed out',
    })).toBeTruthy();
    timeout.unmount();

    render(
      <CampusLocationStatus status="unavailable" />,
    );
    expect(screen.getByRole('heading', {
      name: 'Location unavailable',
    })).toBeTruthy();
  });

  it('explains when the browser cannot share location', () => {
    render(
      <CampusLocationStatus status="unsupported" />,
    );

    expect(screen.getByRole('heading', {
      name: 'Location not supported',
    })).toBeTruthy();
    expect(screen.queryByRole('button', {
      name: 'TRY AGAIN',
    })).toBeNull();
  });
});
