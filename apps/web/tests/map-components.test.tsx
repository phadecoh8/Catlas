import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import type {
  AnchorHTMLAttributes,
  ReactNode,
} from 'react';
import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';

vi.mock('next/link', () => {
  return {
    default: ({
      children,
      href,
      ...rest
    }: AnchorHTMLAttributes<HTMLAnchorElement> & {
      children: ReactNode;
      href: string;
    }) => {
      return (
        <a href={href} {...rest}>
          {children}
        </a>
      );
    },
  };
});

vi.mock('@/components/cats/happy-cat', () => {
  return {
    HappyCat: ({
      className,
    }: {
      className?: string;
    }) => {
      return (
        <span
          className={className}
          data-testid="happy-cat"
        />
      );
    },
  };
});

import {
  ArrivalMessage,
  ARRIVAL_MESSAGE,
} from '@/components/map/arrival-message';
import {
  createDestinationPin,
} from '@/components/map/destination-pin';
import {
  DistanceBadge,
  formatRouteDistance,
} from '@/components/map/distance-badge';
import {
  OffTrailBanner,
  REROUTING_MESSAGE,
} from '@/components/map/off-trail-banner';
import {
  ROUTE_TRAIL_COLOR,
  createRouteTrail,
} from '@/components/map/route-trail';
import type {
  StudentIndoorPlace,
  StudentLocation,
} from '@/lib/student/place-data';

const location: StudentLocation = {
  id: 'location-library',
  buildingId: 'building-main',
  buildingName: 'Main Building',
  name: 'Central Library',
  category: 'Library',
  description: 'Reading rooms',
  photoUrl: null,
  lat: 7.806,
  lng: 5.495,
  openingHours: 'Mon-Fri 8am-4pm',
  visitorAccessible: true,
};

const indoorPlace: StudentIndoorPlace = {
  id: 'indoor-room',
  buildingId: 'building-main',
  floor: 'Ground floor',
  name: 'Room B12',
  type: 'Classroom',
  description: 'MTH 101 classroom',
  photoUrl: null,
};

describe('map components', () => {
  it('formats route distances in kilometres', () => {
    expect(formatRouteDistance(420)).toBe('0.42 km');
    expect(formatRouteDistance(1500)).toBe('1.5 km');
    expect(formatRouteDistance(-5)).toBe('0.00 km');

    render(
      <DistanceBadge
        distanceMetres={420}
        mode="straight"
      />,
    );

    expect(screen.getByText(/0\.42 km/)).toBeTruthy();
    expect(screen.getByText('straight line')).toBeTruthy();
  });

  it('announces rerouting, weak GPS and the manual re-route button', () => {
    const onReroute = vi.fn();

    render(
      <OffTrailBanner
        isRerouting
        isOffTrail
        isWeakGps
        needsManualReroute={false}
        onReroute={onReroute}
      />,
    );

    expect(screen.getByText(REROUTING_MESSAGE)).toBeTruthy();
    expect(screen.getByText(/GPS signal is weak/)).toBeTruthy();
    expect(screen.queryByRole('button', {
      name: 'Re-route',
    })).toBeNull();

    render(
      <OffTrailBanner
        isOffTrail
        isRerouting={false}
        isWeakGps={false}
        needsManualReroute
        onReroute={onReroute}
      />,
    );

    fireEvent.click(screen.getByRole('button', {
      name: 'Re-route',
    }));

    expect(onReroute).toHaveBeenCalledTimes(1);
  });

  it('shows the arrival message with the happy cat and indoor options', () => {
    render(
      <ArrivalMessage
        buildingName="Main Building"
        indoorPlaces={[
          indoorPlace,
        ]}
        locations={[
          location,
        ]}
      />,
    );

    expect(screen.getByText(ARRIVAL_MESSAGE)).toBeTruthy();
    expect(screen.getByTestId('happy-cat')).toBeTruthy();
    expect(screen.getByRole('link', {
      name: /Central Library/,
    })).toBeTruthy();
  });

  it('draws the red trail with the same red as the destination pin', () => {
    const polyline = vi.fn((points: unknown, options: unknown) => {
      return {
        points,
        options,
      };
    });
    const leaflet = {
      polyline,
    } as unknown as typeof import('leaflet');
    const trail = createRouteTrail(leaflet, [
      {
        lat: 7.806,
        lng: 5.494,
      },
      {
        lat: 7.806,
        lng: 5.495,
      },
    ]);

    expect(trail).not.toBeNull();
    expect(polyline).toHaveBeenCalledWith(
      [
        [
          7.806,
          5.494,
        ],
        [
          7.806,
          5.495,
        ],
      ],
      expect.objectContaining({
        color: ROUTE_TRAIL_COLOR,
        weight: 5,
      }),
    );
    expect(ROUTE_TRAIL_COLOR).toBe('#ef4444');
    expect(createRouteTrail(leaflet, [])).toBeNull();
  });

  it('creates a destination pin with escaped place text', () => {
    const divIcon = vi.fn((options: unknown) => {
      return options;
    });
    const leaflet = {
      divIcon,
    } as unknown as typeof import('leaflet');

    const icon = createDestinationPin(
      leaflet,
      'Main <Hall> & "Annex"',
    ) as unknown as {
      html: string;
      iconAnchor: [number, number];
    };

    expect(icon.html).toContain('Main &lt;Hall&gt; &amp; &quot;Annex&quot;');
    expect(icon.html).not.toContain('<Hall>');
    expect(icon.iconAnchor).toEqual([
      17,
      42,
    ]);
  });
});
