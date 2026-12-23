import {
  act,
  render,
  screen,
} from '@testing-library/react';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  HomeLocationLine,
  type HomeBuildingOption,
} from '@/components/home/home-location-line';

const buildings: HomeBuildingOption[] = [
  {
    id: 'building-main',
    name: 'Main Building',
    lat: 7.806,
    lng: 5.495,
  },
  {
    id: 'building-science',
    name: 'Science Block',
    lat: 7.9,
    lng: 5.6,
  },
  {
    id: 'building-hostel',
    name: 'Hostel',
    lat: null,
    lng: null,
  },
];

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

function geolocationCallbacks(
  getCurrentPosition: ReturnType<typeof vi.fn>,
): {
  success: PositionCallback;
  error: PositionErrorCallback | undefined;
} {
  const call = getCurrentPosition.mock.calls[0] as [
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
  } = geolocationCallbacks(getCurrentPosition);

  act(() => {
    success({
      coords: {
        latitude,
        longitude,
      },
    } as GeolocationPosition);
  });
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('home location line', () => {
  it('names the nearest school building from the device location', async () => {
    const getCurrentPosition = stubGeolocation();

    render(<HomeLocationLine buildings={buildings} />);

    expect(screen.getByText('Checking your location...')).toBeTruthy();
    succeedAt(getCurrentPosition);

    expect(await screen.findByText('Near Main Building')).toBeTruthy();
  });

  it('falls back to the current location when buildings have no coordinates', async () => {
    const getCurrentPosition = stubGeolocation();

    render(<HomeLocationLine buildings={[]} />);
    succeedAt(getCurrentPosition);

    expect(await screen.findByText('Your current location')).toBeTruthy();
  });

  it('handles denied, unavailable and unsupported location states', () => {
    const getCurrentPosition = stubGeolocation();
    const {
      unmount,
    } = render(<HomeLocationLine buildings={buildings} />);

    const {
      error,
    } = geolocationCallbacks(getCurrentPosition);

    act(() => {
      error?.({
        code: 1,
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
        message: '',
      } as GeolocationPositionError);
    });

    expect(screen.getByText('Location permission denied')).toBeTruthy();
    unmount();

    const unavailable = stubGeolocation();

    const unavailableRender = render(
      <HomeLocationLine buildings={buildings} />,
    );
    const callbacks = geolocationCallbacks(unavailable);

    act(() => {
      callbacks.error?.({
        code: 2,
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
        message: '',
      } as GeolocationPositionError);
    });

    expect(screen.getByText('Location unavailable')).toBeTruthy();
    unavailableRender.unmount();

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: undefined,
    });

    render(<HomeLocationLine buildings={buildings} />);

    expect(screen.getByText('Location unavailable')).toBeTruthy();
  });
});
