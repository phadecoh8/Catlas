import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type {
  AnchorHTMLAttributes,
  ReactNode,
} from 'react';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  NearMePage,
} from '@/components/near-me/near-me-page';
import {
  buildStudentPlaces,
  type StudentPlace,
} from '@/lib/student/place-data';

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

const places: StudentPlace[] = buildStudentPlaces(
  [
    {
      id: 'building-main',
      name: 'Main Building',
      description: 'Central administration',
      photoUrl: null,
      lat: 7.806,
      lng: 5.495,
      openingHours: 'Mon-Fri 8am-4pm',
    },
    {
      id: 'building-science',
      name: 'Science Block',
      description: 'Science departments',
      photoUrl: null,
      lat: 7.9,
      lng: 5.6,
      openingHours: '',
    },
    {
      id: 'building-hostel',
      name: 'Hostel',
      description: 'Student housing',
      photoUrl: null,
      lat: null,
      lng: null,
      openingHours: '',
    },
  ],
  [
    {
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
    },
  ],
);

const fetchMock = vi.fn();

function placesResponse(
  items: StudentPlace[] = places,
): Response {
  return Response.json({
    places: items,
  });
}

function stubGeolocation() {
  const getCurrentPosition = vi.fn();

  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition,
    },
  });

  return getCurrentPosition;
}

function positionOptions(
  getCurrentPosition: ReturnType<typeof vi.fn>,
): {
  success: PositionCallback;
  error: PositionErrorCallback | undefined;
} {
  const calls = getCurrentPosition.mock.calls;
  const call = calls[calls.length - 1] as [
    PositionCallback,
    PositionErrorCallback | undefined,
    PositionOptions | undefined,
  ];

  return {
    success: call[0],
    error: call[1],
  };
}

function succeedAt(
  getCurrentPosition: ReturnType<typeof vi.fn>,
  latitude = 7.8061,
  longitude = 5.4951,
) {
  const {
    success,
  } = positionOptions(getCurrentPosition);

  act(() => {
    success({
      coords: {
        latitude,
        longitude,
      },
    } as GeolocationPosition);
  });
}

function failWith(
  getCurrentPosition: ReturnType<typeof vi.fn>,
  code: number,
) {
  const {
    error,
  } = positionOptions(getCurrentPosition);

  act(() => {
    error?.({
      code,
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
      message: '',
    } as GeolocationPositionError);
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(placesResponse());
  vi.stubGlobal('fetch', fetchMock);
});

describe('near me page', () => {
  it('sorts school buildings by distance from the device', async () => {
    const getCurrentPosition = stubGeolocation();

    render(<NearMePage />);

    expect(screen.getByText('Getting your location...')).toBeTruthy();
    succeedAt(getCurrentPosition);

    const list = await screen.findByRole('list', {
      name: 'Nearby buildings',
    });
    const rows = within(list).getAllByRole('listitem');

    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain('Main Building');
    expect(rows[0]?.textContent).toMatch(/\d+ m/);
    expect(rows[1]?.textContent).toContain('Science Block');
    expect(rows[1]?.textContent).toMatch(/\d+\.\d+ km/);
    expect(within(list).queryByText('Hostel')).toBeNull();
    expect(within(list).queryByText('Central Library')).toBeNull();
  });

  it('explains a denied permission and lets the user retry', async () => {
    const getCurrentPosition = stubGeolocation();

    render(<NearMePage />);
    failWith(getCurrentPosition, 1);

    expect(screen.getByRole('heading', {
      name: 'Location permission denied',
    })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', {
      name: 'TRY AGAIN',
    }));

    await waitFor(() => {
      expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    });
    succeedAt(getCurrentPosition);

    expect(await screen.findByRole('list', {
      name: 'Nearby buildings',
    })).toBeTruthy();
  });

  it('shows timeout, unavailable and unsupported location states', () => {
    const getCurrentPosition = stubGeolocation();
    const {
      unmount,
    } = render(<NearMePage />);

    failWith(getCurrentPosition, 3);
    expect(screen.getByRole('heading', {
      name: 'Location request timed out',
    })).toBeTruthy();
    unmount();

    const unavailable = stubGeolocation();

    render(<NearMePage />);
    failWith(unavailable, 2);
    expect(screen.getByRole('heading', {
      name: 'Location unavailable',
    })).toBeTruthy();

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: undefined,
    });

    render(<NearMePage />);
    expect(screen.getByRole('heading', {
      name: 'Location not supported',
    })).toBeTruthy();
  });

  it('retries loading campus buildings after a request error', async () => {
    const getCurrentPosition = stubGeolocation();

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    render(<NearMePage />);
    succeedAt(getCurrentPosition);

    expect(await screen.findByRole('heading', {
      name: 'Could not load campus buildings',
    })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', {
      name: 'TRY AGAIN',
    }));

    expect(await screen.findByRole('list', {
      name: 'Nearby buildings',
    })).toBeTruthy();
  });

  it('shows empty school data and missing coordinate states', async () => {
    const getCurrentPosition = stubGeolocation();

    fetchMock.mockResolvedValue(placesResponse([]));
    const {
      unmount,
    } = render(<NearMePage />);

    succeedAt(getCurrentPosition);
    expect(await screen.findByRole('heading', {
      name: 'No campus buildings yet',
    })).toBeTruthy();
    unmount();

    const retryPosition = stubGeolocation();

    fetchMock.mockResolvedValue(placesResponse(places.filter((place) => {
      return place.id === 'building-hostel';
    })));
    render(<NearMePage />);
    succeedAt(retryPosition);

    expect(await screen.findByRole('heading', {
      name: 'Building coordinates not added',
    })).toBeTruthy();
  });
});
