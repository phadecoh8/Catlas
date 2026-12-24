import {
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
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  GuestPage,
} from '@/components/guest/guest-page';
import {
  buildStudentPlaces,
  type StudentPlace,
} from '@/lib/student/place-data';

type MockPin = {
  id: string;
  placeId: string;
  name: string;
};

type MockMapProps = {
  pins?: readonly MockPin[];
  onSelectPin?: (placeId: string) => void;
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
        return (
          <div data-testid="campus-map-view">
            {props.pins?.map((pin) => {
              return (
                <button
                  key={pin.id}
                  onClick={() => props.onSelectPin?.(pin.placeId)}
                  type="button"
                >
                  {`Map pin ${pin.name}`}
                </button>
              );
            })}
          </div>
        );
      };
    },
  };
});

vi.mock('@/components/layout/theme-toggle', () => {
  return {
    ThemeToggle: () => {
      return <span data-testid="theme-toggle" />;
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

const fetchMock = vi.fn();

function placesResponse(
  items: StudentPlace[] = places,
): Response {
  return Response.json({
    places: items,
  });
}

function guestKey(): string {
  return 'catlas:guest-recent-searches';
}

beforeEach(() => {
  window.localStorage.clear();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(placesResponse());
  vi.stubGlobal('fetch', fetchMock);
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      watchPosition: vi.fn(() => 1),
      clearWatch: vi.fn(),
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('guest page', () => {
  it('asks for a school when opened without one', () => {
    render(<GuestPage initialSchoolId="   " />);

    expect(screen.getByRole('heading', {
      name: 'Choose a school to continue',
    })).toBeTruthy();
    expect(screen.getByRole('link', {
      name: 'Back to sign in',
    }).getAttribute('href')).toBe('/login');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('loads visitor places for the selected school with a guest header', async () => {
    const {
      container,
    } = render(<GuestPage initialSchoolId="school-1" />);

    expect(screen.getByText('Guest')).toBeTruthy();
    expect(screen.getByTestId('theme-toggle')).toBeTruthy();
    expect(screen.getByRole('link', {
      name: 'Sign in',
    }).getAttribute('href')).toBe('/login');
    expect(screen.getByText('Loading visitor places...')).toBeTruthy();

    const row = await screen.findByRole('button', {
      name: /^Central Library/,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/guest/places?school_id=school-1',
      {
        cache: 'no-store',
      },
    );
    expect(screen.getByRole('heading', {
      name: 'Visitor map',
    })).toBeTruthy();
    expect(await screen.findByTestId('campus-map-view')).toBeTruthy();

    fireEvent.click(row);

    const details = screen.getByLabelText('Visitor place details');

    expect(within(details).getByRole('heading', {
      name: 'Central Library',
    })).toBeTruthy();
    expect(within(details).getByText(
      'Reading rooms and visitor desk',
    )).toBeTruthy();
    expect(within(details).getByText('Mon-Fri 8am-4pm')).toBeTruthy();
    expect(within(details).getByText('Visitor accessible')).toBeTruthy();

    const hrefs = Array.from(container.querySelectorAll('a')).map((link) => {
      return link.getAttribute('href');
    });

    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.every((href) => {
      return href === '/' || href === '/login';
    })).toBe(true);

    fireEvent.click(within(details).getByRole('button', {
      name: 'Close place details',
    }));

    expect(screen.queryByLabelText('Visitor place details')).toBeNull();
  });

  it('opens inline details from a visitor map pin', async () => {
    render(<GuestPage initialSchoolId="school-1" />);

    const pin = await screen.findByRole('button', {
      name: 'Map pin Central Library',
    });

    fireEvent.click(pin);

    expect(screen.getByLabelText('Visitor place details')).toBeTruthy();
  });

  it('filters visitor places and keeps recent searches on the device', async () => {
    render(<GuestPage initialSchoolId="school-1" />);

    const input = await screen.findByLabelText('Search visitor places');

    fireEvent.change(input, {
      target: {
        value: 'zzz',
      },
    });

    expect(screen.getByRole('heading', {
      name: 'Results',
    })).toBeTruthy();
    expect(screen.getByText('No visitor place found')).toBeTruthy();

    fireEvent.change(input, {
      target: {
        value: 'library',
      },
    });
    fireEvent.submit(input.closest('form') as HTMLFormElement);

    await waitFor(() => {
      expect(window.localStorage.getItem(guestKey())).toBe(
        JSON.stringify([
          'library',
        ]),
      );
    });
    expect(window.localStorage.getItem('catlas:recent-searches')).toBeNull();

    fireEvent.click(screen.getByRole('button', {
      name: 'Clear search',
    }));

    expect(screen.getByRole('heading', {
      name: 'Recent searches',
    })).toBeTruthy();
    expect(screen.getByRole('button', {
      name: 'library',
    })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', {
      name: 'Clear',
    }));

    expect(screen.queryByRole('heading', {
      name: 'Recent searches',
    })).toBeNull();
    expect(window.localStorage.getItem(guestKey())).toBe('[]');
  });

  it('restores recent guest searches from device storage', async () => {
    window.localStorage.setItem(
      guestKey(),
      JSON.stringify([
        'Main Building',
      ]),
    );
    render(<GuestPage initialSchoolId="school-1" />);

    expect(await screen.findByRole('heading', {
      name: 'Recent searches',
    })).toBeTruthy();
    expect(screen.getByRole('button', {
      name: 'Main Building',
    })).toBeTruthy();
  });

  it('respects low data mode and unlocks the visitor map on request', async () => {
    window.localStorage.setItem('catlas:low-data', 'true');
    render(<GuestPage initialSchoolId="school-1" />);

    await screen.findByRole('heading', {
      name: 'Visitor map',
    });
    expect(screen.getByRole('heading', {
      name: 'Low data mode is on',
    })).toBeTruthy();
    expect(screen.queryByTestId('campus-map-view')).toBeNull();

    fireEvent.click(screen.getByRole('button', {
      name: 'LOAD MAP',
    }));

    expect(await screen.findByTestId('campus-map-view')).toBeTruthy();
    expect(screen.queryByText('Low data mode is on')).toBeNull();
  });

  it('shows an empty state when no visitor places exist', async () => {
    fetchMock.mockResolvedValue(placesResponse([]));
    render(<GuestPage initialSchoolId="school-1" />);

    expect(await screen.findByRole('heading', {
      name: 'No visitor places yet',
    })).toBeTruthy();
    expect(screen.queryByRole('heading', {
      name: 'Visitor map',
    })).toBeNull();
  });

  it('shows an error and retries loading visitor places', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    render(<GuestPage initialSchoolId="school-1" />);

    expect(await screen.findByRole('heading', {
      name: 'Could not load visitor places',
    })).toBeTruthy();
    expect(screen.getByText(/Check your connection/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', {
      name: 'TRY AGAIN',
    }));

    expect(await screen.findByRole('button', {
      name: /^Central Library/,
    })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
