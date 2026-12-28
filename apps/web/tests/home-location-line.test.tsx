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
} from '@/components/home/home-location-line';

const schoolName = 'Federal University, Oye-Ekiti (Ikole Campus)';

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

function succeedWithLocation(
  getCurrentPosition: ReturnType<typeof vi.fn>,
) {
  const {
    success,
  } = geolocationCallbacks(getCurrentPosition);

  act(() => {
    success({
      coords: {
        latitude: 7.8061,
        longitude: 5.4951,
      },
    } as GeolocationPosition);
  });
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('home location line', () => {
  it('shows device coordinates and distance to the school', async () => {
    const getCurrentPosition = stubGeolocation();

    render(
      <HomeLocationLine
        campusCoordinates={[
          {
            lat: 7.8061,
            lng: 5.4951,
          },
        ]}
        schoolName={schoolName}
      />,
    );

    expect(screen.getByText('Checking your location...')).toBeTruthy();
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    succeedWithLocation(getCurrentPosition);

    expect(
      await screen.findByText(`7.80610, 5.49510 · 0 m to ${schoolName}`),
    ).toBeTruthy();
  });

  it('shows coordinates when no campus coordinates are available', async () => {
    const getCurrentPosition = stubGeolocation();

    render(
      <HomeLocationLine
        campusCoordinates={[]}
        schoolName="  "
      />,
    );
    succeedWithLocation(getCurrentPosition);

    expect(await screen.findByText('7.80610, 5.49510')).toBeTruthy();
  });

  it('handles denied, unavailable and unsupported location states', () => {
    const getCurrentPosition = stubGeolocation();
    const {
      unmount,
    } = render(
      <HomeLocationLine
        campusCoordinates={[]}
        schoolName={schoolName}
      />,
    );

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
      <HomeLocationLine
        campusCoordinates={[]}
        schoolName={schoolName}
      />,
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

    render(
      <HomeLocationLine
        campusCoordinates={[]}
        schoolName={schoolName}
      />,
    );

    expect(screen.getByText('Location unavailable')).toBeTruthy();
  });
});
