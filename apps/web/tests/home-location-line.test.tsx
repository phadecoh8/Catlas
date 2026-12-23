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
  it('asks for device location and shows the real school name', async () => {
    const getCurrentPosition = stubGeolocation();

    render(<HomeLocationLine schoolName={schoolName} />);

    expect(screen.getByText('Checking your location...')).toBeTruthy();
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    succeedWithLocation(getCurrentPosition);

    expect(await screen.findByText(schoolName)).toBeTruthy();
  });

  it('shows a general label when no school name is available', async () => {
    const getCurrentPosition = stubGeolocation();

    render(<HomeLocationLine schoolName="  " />);
    succeedWithLocation(getCurrentPosition);

    expect(await screen.findByText('Your current location')).toBeTruthy();
  });

  it('handles denied, unavailable and unsupported location states', () => {
    const getCurrentPosition = stubGeolocation();
    const {
      unmount,
    } = render(<HomeLocationLine schoolName={schoolName} />);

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
      <HomeLocationLine schoolName={schoolName} />,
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

    render(<HomeLocationLine schoolName={schoolName} />);

    expect(screen.getByText('Location unavailable')).toBeTruthy();
  });
});
