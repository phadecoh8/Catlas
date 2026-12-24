import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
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
  CampusMapScreen,
} from '@/components/map/campus-map-screen';
import {
  buildStudentPlaces,
  type StudentPlace,
} from '@/lib/student/place-data';

type MockPin = {
  id: string;
  placeId: string;
  name: string;
};

type MockCoordinate = {
  lat: number;
  lng: number;
};

type MockMapProps = {
  pins?: readonly MockPin[];
  selectedPinId?: string | null;
  onSelectPin?: (placeId: string) => void;
  userLocation?: MockCoordinate | null;
  userAccuracy?: number | null;
};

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

vi.mock('next/dynamic', () => {
  return {
    default: () => {
      return (props: MockMapProps) => {
        const location = props.userLocation
          ? `${props.userLocation.lat},${props.userLocation.lng}`
          : '';

        return (
          <div
            data-accuracy={props.userAccuracy ?? ''}
            data-location={location}
            data-selected={props.selectedPinId ?? ''}
            data-testid="campus-map-view"
          >
            {props.pins?.map((pin) => {
              return (
                <button
                  key={pin.id}
                  onClick={() => props.onSelectPin?.(pin.placeId)}
                  type="button"
                >
                  {`Pin ${pin.name}`}
                </button>
              );
            })}
          </div>
        );
      };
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
  ],
  [
    {
      id: 'location-library',
      buildingId: 'building-main',
      buildingName: 'Main Building',
      name: 'Central Library',
      category: 'Library',
      description: 'Reading rooms and visitor desk',
      photoUrl: null,
      lat: 7.807,
      lng: 5.496,
      openingHours: 'Mon-Fri 8am-4pm',
      visitorAccessible: true,
    },
  ],
);

const placesWithoutCoordinates: StudentPlace[] = buildStudentPlaces(
  [
    {
      id: 'building-main',
      name: 'Main Building',
      description: 'Central administration',
      photoUrl: null,
      lat: null,
      lng: null,
      openingHours: '',
    },
  ],
  [],
);

const watchPosition = vi.fn();
const clearWatch = vi.fn();

function lastWatchCallbacks(): {
  success: PositionCallback;
  error: PositionErrorCallback | undefined;
} {
  const call = watchPosition.mock.calls[
    watchPosition.mock.calls.length - 1
  ] as [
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
  latitude = 7.8061,
  longitude = 5.4951,
  accuracy = 12,
) {
  const {
    success,
  } = lastWatchCallbacks();

  act(() => {
    success({
      coords: {
        latitude,
        longitude,
        accuracy,
      },
      timestamp: 1_000,
    } as GeolocationPosition);
  });
}

function failWith(code: number) {
  const {
    error,
  } = lastWatchCallbacks();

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
  window.localStorage.clear();
  watchPosition.mockReset();
  watchPosition.mockReturnValue(1);
  clearWatch.mockReset();
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      watchPosition,
      clearWatch,
    },
  });
});

describe('campus map screen', () => {
  it('reports unavailable campus places', () => {
    render(
      <CampusMapScreen
        places={[]}
        placesUnavailable
      />,
    );

    expect(screen.getByRole('heading', {
      name: 'Campus map unavailable',
    })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain(
      'Campus places are unavailable',
    );
    expect(screen.queryByTestId('campus-map-view')).toBeNull();
  });

  it('shows an empty state when the school has no places', () => {
    render(<CampusMapScreen places={[]} />);

    expect(screen.getByRole('heading', {
      name: 'No campus places yet',
    })).toBeTruthy();
    expect(screen.getByRole('link', {
      name: 'FIND A PLACE',
    }).getAttribute('href')).toBe('/search');
  });

  it('explains when places have no coordinates', () => {
    render(<CampusMapScreen places={placesWithoutCoordinates} />);

    expect(screen.getByRole('heading', {
      name: 'Campus coordinates not added yet',
    })).toBeTruthy();
    expect(screen.queryByTestId('campus-map-view')).toBeNull();
  });

  it(
    'renders building and place pins with map controls and location status',
    async () => {
      render(<CampusMapScreen places={places} />);

      const map = await screen.findByTestId('campus-map-view');

      expect(screen.getByRole('heading', {
        name: 'Campus map',
      })).toBeTruthy();
      expect(screen.getByRole('button', {
        name: 'Pin Main Building',
      })).toBeTruthy();
      expect(screen.getByRole('button', {
        name: 'Pin Central Library',
      })).toBeTruthy();
      expect(map.getAttribute('data-selected')).toBe('');

      await waitFor(() => {
        expect(watchPosition).toHaveBeenCalled();
      });
      expect(screen.getByText('Finding your location...')).toBeTruthy();

      succeedAt();

      await waitFor(() => {
        expect(map.getAttribute('data-location')).toBe('7.8061,5.4951');
      });
      expect(map.getAttribute('data-accuracy')).toBe('12');
      expect(screen.queryByText('Finding your location...')).toBeNull();
    },
  );

  it('shows a denied permission state and retries on request', async () => {
    render(<CampusMapScreen places={places} />);
    await screen.findByTestId('campus-map-view');

    await waitFor(() => {
      expect(watchPosition).toHaveBeenCalledTimes(1);
    });
    failWith(1);

    expect(await screen.findByRole('heading', {
      name: 'Location permission denied',
    })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', {
      name: 'TRY AGAIN',
    }));

    await waitFor(() => {
      expect(watchPosition).toHaveBeenCalledTimes(2);
    });
  });

  it(
    'gates the map behind low data mode until the user loads it',
    async () => {
      window.localStorage.setItem('catlas:low-data', 'true');
      render(<CampusMapScreen places={places} />);

      expect(await screen.findByRole('heading', {
        name: 'Low data mode is on',
      })).toBeTruthy();
      expect(screen.queryByTestId('campus-map-view')).toBeNull();
      expect(watchPosition).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', {
        name: 'LOAD MAP',
      }));

      expect(await screen.findByTestId('campus-map-view')).toBeTruthy();
      expect(screen.queryByText('Low data mode is on')).toBeNull();
    },
  );

  it('opens the selected place sheet and closes it', async () => {
    render(<CampusMapScreen places={places} />);
    const map = await screen.findByTestId('campus-map-view');

    fireEvent.click(screen.getByRole('button', {
      name: 'Pin Central Library',
    }));

    const sheet = screen.getByLabelText('Selected place details');

    expect(sheet.textContent).toContain('Central Library');
    expect(sheet.textContent).toContain('Library · Main Building');
    expect(sheet.textContent).toContain('Mon-Fri 8am-4pm');
    expect(sheet.textContent).toContain('Reading rooms and visitor desk');
    expect(screen.getByRole('link', {
      name: 'Go to Details',
    }).getAttribute('href')).toBe('/location/location-library');
    expect(map.getAttribute('data-selected')).toBe('location-library');

    fireEvent.click(screen.getByRole('button', {
      name: 'Close place details',
    }));

    expect(screen.queryByLabelText('Selected place details')).toBeNull();
    expect(map.getAttribute('data-selected')).toBe('');
  });
});
