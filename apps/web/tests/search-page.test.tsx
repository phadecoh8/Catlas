import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type {
  AnchorHTMLAttributes,
  MouseEvent,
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
  SearchPage,
} from '@/components/search/search-page';
import {
  buildStudentPlaces,
  type StudentPlace,
} from '@/lib/student/place-data';

vi.mock('next/link', () => {
  return {
    default: ({
      children,
      href,
      onClick,
      ...rest
    }: AnchorHTMLAttributes<HTMLAnchorElement> & {
      children: ReactNode;
      href: string;
      onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
    }) => {
      return (
        <a
          href={href}
          onClick={(event) => {
            event.preventDefault();
            onClick?.(event);
          }}
          {...rest}
        >
          {children}
        </a>
      );
    },
  };
});

vi.mock('@/components/cats/calm-cat', () => {
  return {
    CalmCat: () => {
      return <span data-testid="calm-cat" />;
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
      description: 'Reading rooms and archives',
      photoUrl: null,
      lat: 7.806,
      lng: 5.495,
      openingHours: 'Mon-Fri 8am-4pm',
      visitorAccessible: true,
    },
    {
      id: 'location-lab',
      buildingId: 'building-science',
      buildingName: 'Science Block',
      name: 'Physics Lab',
      category: 'Laboratory',
      description: 'Undergraduate physics',
      photoUrl: null,
      lat: null,
      lng: null,
      openingHours: '',
      visitorAccessible: false,
    },
    {
      id: 'location-office',
      buildingId: 'building-main',
      buildingName: 'Main Building',
      name: 'Exams Office',
      category: 'Office',
      description: 'Student records',
      photoUrl: null,
      lat: null,
      lng: null,
      openingHours: 'Mon-Fri 8am-4pm',
      visitorAccessible: false,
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

function searchInput(): HTMLInputElement {
  return screen.getByLabelText(
    'Search campus places',
  ) as HTMLInputElement;
}

beforeEach(() => {
  window.localStorage.clear();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(placesResponse());
  vi.stubGlobal('fetch', fetchMock);
});

describe('student search page', () => {
  it('fetches school places and shows the start screen', async () => {
    window.localStorage.setItem(
      'catlas:recent-searches',
      JSON.stringify([
        'Library',
      ]),
    );
    render(<SearchPage initialQuery="" />);

    expect(screen.getByText('Loading campus places...')).toBeTruthy();
    expect(await screen.findByText('Central Library')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/student/places',
      {
        cache: 'no-store',
      },
    );
    expect(screen.getByRole('button', {
      name: /Library.*Recent search/i,
    })).toBeTruthy();

    const link = screen.getByRole('link', {
      name: /Central Library/,
    });

    expect(link.getAttribute('href')).toBe('/location/location-library');
  });

  it('filters by query, tabs and real location categories', async () => {
    render(<SearchPage initialQuery="" />);
    await screen.findByText('Central Library');

    fireEvent.change(searchInput(), {
      target: {
        value: 'main',
      },
    });

    expect(screen.getByRole('heading', {
      name: 'Results',
    })).toBeTruthy();
    expect(screen.getByText('3 PLACES')).toBeTruthy();
    expect(screen.getByText('Central Library')).toBeTruthy();
    expect(screen.getByText('Main Building')).toBeTruthy();
    expect(screen.queryByText('Physics Lab')).toBeNull();

    fireEvent.click(screen.getByRole('button', {
      name: 'Buildings',
    }));

    expect(screen.getByText('1 PLACE')).toBeTruthy();
    expect(screen.queryByText('Central Library')).toBeNull();

    fireEvent.click(screen.getByRole('button', {
      name: 'Rooms',
    }));

    expect(screen.getByText('2 PLACES')).toBeTruthy();
    expect(screen.getByText('Central Library')).toBeTruthy();
    expect(screen.getByText('Exams Office')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', {
      name: 'Open search filters',
    }));
    fireEvent.click(screen.getByRole('button', {
      name: 'Library (1)',
    }));

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('button', {
      name: 'SHOW 1 PLACE',
    })).toBeTruthy();
    expect(screen.queryByText('Exams Office')).toBeNull();

    fireEvent.click(screen.getByRole('button', {
      name: 'SHOW 1 PLACE',
    }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('1 PLACE')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', {
      name: 'Open search filters',
    }));
    fireEvent.click(screen.getByRole('button', {
      name: 'RESET FILTERS',
    }));

    expect(screen.getByRole('button', {
      name: 'SHOW 2 PLACES',
    })).toBeTruthy();
  });

  it('stores recent searches on submit and when opening a place', async () => {
    render(<SearchPage initialQuery="" />);
    await screen.findByText('Central Library');

    fireEvent.change(searchInput(), {
      target: {
        value: 'science',
      },
    });
    fireEvent.submit(searchInput().closest('form')!);

    expect(window.localStorage.getItem('catlas:recent-searches'))
      .toBe(JSON.stringify([
        'science',
      ]));

    fireEvent.click(screen.getByRole('button', {
      name: 'Clear search',
    }));
    fireEvent.click(screen.getByRole('button', {
      name: /science.*Recent search/i,
    }));

    expect(searchInput().value).toBe('science');
    expect(screen.getByText('Science Block')).toBeTruthy();

    fireEvent.change(searchInput(), {
      target: {
        value: 'main',
      },
    });
    fireEvent.click(screen.getByRole('link', {
      name: /^Central Library/,
    }));

    const stored = JSON.parse(
      window.localStorage.getItem('catlas:recent-searches') ?? '[]',
    ) as string[];

    expect(stored).toEqual([
      'main',
      'science',
    ]);
  });

  it('shows the empty school state before any data is added', async () => {
    fetchMock.mockResolvedValue(placesResponse([]));
    render(<SearchPage initialQuery="" />);

    expect(await screen.findByText(
      'Your school has not added campus places yet.',
    )).toBeTruthy();

    fireEvent.change(searchInput(), {
      target: {
        value: 'library',
      },
    });

    expect(await screen.findByRole('heading', {
      name: 'No campus places yet',
    })).toBeTruthy();
  });

  it('retries after the places request fails', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    render(<SearchPage initialQuery="library" />);

    expect(await screen.findByRole('heading', {
      name: 'Could not load places',
    })).toBeTruthy();
    expect(screen.getByText(
      'Campus places are unavailable right now. Check your connection and try again.',
    )).toBeTruthy();

    fireEvent.click(screen.getByRole('button', {
      name: 'TRY AGAIN',
    }));

    expect(await screen.findByText('Central Library')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows the route error message returned by the API', async () => {
    fetchMock.mockResolvedValue(Response.json({
      error: {
        code: 'PLACES_QUERY_FAILED',
        message: 'Campus places could not be read.',
      },
    }, {
      status: 502,
    }));
    render(<SearchPage initialQuery="library" />);

    await waitFor(() => {
      expect(screen.getByRole('heading', {
        name: 'Could not load places',
      })).toBeTruthy();
    });
    expect(screen.getByText('Campus places could not be read.'))
      .toBeTruthy();
  });
});
