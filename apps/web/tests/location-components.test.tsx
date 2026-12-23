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
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  BookmarkButton,
} from '@/components/location/bookmark-button';
import {
  IndoorList,
} from '@/components/location/indoor-list';
import {
  LocationCard,
} from '@/components/location/location-card';
import type {
  StudentIndoorPlace,
  StudentLocation,
  StudentPlace,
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

const place: StudentPlace = {
  id: 'place-library',
  kind: 'location',
  name: 'Central Library',
  category: 'Library',
  description: 'Reading rooms and archives',
  photoUrl: 'https://example.test/library.jpg',
  buildingId: 'building-main',
  buildingName: 'Main Building',
  lat: 7.806,
  lng: 5.495,
  openingHours: 'Mon-Fri 8am-4pm',
  visitorAccessible: true,
};

const library: StudentLocation = {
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
};

const office: StudentLocation = {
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
};

const room: StudentIndoorPlace = {
  id: 'indoor-room',
  buildingId: 'building-main',
  floor: 'Ground floor',
  name: 'Room B12',
  type: 'Classroom',
  description: 'MTH 101 classroom',
  photoUrl: null,
};

beforeEach(() => {
  window.localStorage.clear();
});

describe('location card', () => {
  it('shows the real photo, details and visitor status', () => {
    render(<LocationCard place={place} />);

    const photo = screen.getByRole('img', {
      name: 'Photo of Central Library',
    }) as HTMLImageElement;

    expect(photo.src).toBe('https://example.test/library.jpg');
    expect(screen.getByRole('heading', {
      name: 'Central Library',
    })).toBeTruthy();
    expect(screen.getByText('Library · Main Building')).toBeTruthy();
    expect(screen.getByText('Mon-Fri 8am-4pm')).toBeTruthy();
    expect(screen.getByText('Visitor accessible')).toBeTruthy();
    expect(screen.getByText('Reading rooms and archives')).toBeTruthy();
  });

  it('shows a placeholder and hides missing details', () => {
    render(
      <LocationCard
        place={{
          ...place,
          photoUrl: null,
          description: '',
          openingHours: '',
          visitorAccessible: false,
        }}
      />,
    );

    expect(screen.getByRole('img', {
      name: 'No building photo added yet',
    })).toBeTruthy();
    expect(screen.queryByText('Mon-Fri 8am-4pm')).toBeNull();
    expect(screen.queryByText('Visitor accessible')).toBeNull();
    expect(screen.queryByText('Reading rooms and archives')).toBeNull();
  });
});

describe('indoor list', () => {
  it('explains when the building has nothing inside yet', () => {
    render(
      <IndoorList
        indoorPlaces={[]}
        locations={[]}
      />,
    );

    expect(screen.getByText(
      'No rooms, offices or indoor places have been added here yet.',
    )).toBeTruthy();
  });

  it('lists rooms as links and indoor places with their floor', () => {
    render(
      <IndoorList
        indoorPlaces={[
          room,
        ]}
        locations={[
          library,
          office,
        ]}
      />,
    );

    const libraryLink = screen.getByRole('link', {
      name: /Central Library/,
    });

    expect(libraryLink.getAttribute('href')).toBe(
      '/location/location-library',
    );
    expect(screen.getByText(
      'Library · Reading rooms and archives',
    )).toBeTruthy();
    expect(screen.getByRole('link', {
      name: /Exams Office/,
    }).getAttribute('href')).toBe('/location/location-office');
    expect(screen.getByText('Office · Student records')).toBeTruthy();
    expect(screen.getByText('Room B12')).toBeTruthy();
    expect(screen.getByText(
      'Ground floor · Classroom · MTH 101 classroom',
    )).toBeTruthy();
    expect(screen.queryByRole('link', {
      name: /Room B12/,
    })).toBeNull();
  });
});

describe('bookmark button', () => {
  it('toggles a local-device bookmark', () => {
    render(<BookmarkButton placeId="place-library" />);

    const button = screen.getByRole('button', {
      name: 'SAVE PLACE',
    });

    expect(button.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(button);

    expect(screen.getByRole('button', {
      name: 'SAVED ON THIS DEVICE',
    }).getAttribute('aria-pressed')).toBe('true');
    expect(window.localStorage.getItem('catlas:bookmarks')).toBe(
      JSON.stringify([
        'place-library',
      ]),
    );

    fireEvent.click(screen.getByRole('button', {
      name: 'SAVED ON THIS DEVICE',
    }));

    expect(screen.getByRole('button', {
      name: 'SAVE PLACE',
    }).getAttribute('aria-pressed')).toBe('false');
    expect(window.localStorage.getItem('catlas:bookmarks')).toBe('[]');
  });

  it('restores a bookmark saved on this device', async () => {
    window.localStorage.setItem(
      'catlas:bookmarks',
      JSON.stringify([
        'place-library',
      ]),
    );
    render(<BookmarkButton placeId="place-library" />);

    expect(await screen.findByRole('button', {
      name: 'SAVED ON THIS DEVICE',
    })).toBeTruthy();
  });
});
