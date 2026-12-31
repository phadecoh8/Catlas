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
  EssentialsDirectory,
} from '@/components/location/essentials-directory';
import {
  placeIconFor,
} from '@/components/location/place-icon';
import {
  ESSENTIAL_CATEGORIES,
  findEssentialCategory,
  isEssentialCategory,
} from '@/lib/places/essentials';
import type {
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

vi.mock('@/components/cats/calm-cat', () => {
  return {
    CalmCat: () => {
      return <span data-testid="calm-cat" />;
    },
  };
});

function makePlace(
  id: string,
  name: string,
  category: string,
): StudentPlace {
  return {
    id,
    kind: 'location',
    name,
    category,
    description: `${name} description`,
    photoUrl: null,
    buildingId: 'building-main',
    buildingName: 'Main Building',
    lat: 7.806,
    lng: 5.495,
    openingHours: 'Mon-Fri 8am-4pm',
    visitorAccessible: false,
  };
}

const places: StudentPlace[] = [
  makePlace('place-cbt', 'Main CBT Centre', 'CBT centre'),
  makePlace('place-ict', 'ICT Hub', 'ICT centre'),
  makePlace('place-mart', 'Campus Mini Mart', 'Mini mart'),
  makePlace('place-rect', 'Student Relaxation Centre', 'Relaxation centre'),
  makePlace('place-library', 'Central Library', 'Library'),
  {
    ...makePlace('place-building', 'Main Building', ''),
    kind: 'building',
  },
];

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(Response.json({
    places,
  }));
  vi.stubGlobal('fetch', fetchMock);
});

describe('essential categories', () => {
  it('lists the four supported categories', () => {
    expect(ESSENTIAL_CATEGORIES).toEqual([
      'CBT centre',
      'ICT centre',
      'Mini mart',
      'Relaxation centre',
    ]);
  });

  it('matches categories without case or extra spaces', () => {
    expect(findEssentialCategory('  cbt CENTRE ')).toBe('CBT centre');
    expect(findEssentialCategory('library')).toBeNull();
    expect(findEssentialCategory('   ')).toBeNull();
    expect(isEssentialCategory('Mini mart')).toBe(true);
    expect(isEssentialCategory('Office')).toBe(false);
  });

  it('uses distinct icons for essential categories', () => {
    expect(placeIconFor('CBT centre').tone).toBe('green');
    expect(placeIconFor('ICT centre').tone).toBe('blue');
    expect(placeIconFor('Mini mart').tone).toBe('orange');
    expect(placeIconFor('Relaxation centre').tone).toBe('purple');
  });
});

describe('essentials directory', () => {
  it('shows only essential locations grouped by category', async () => {
    render(<EssentialsDirectory />);

    expect(await screen.findByText('Main CBT Centre')).toBeTruthy();
    expect(screen.getByText('ICT Hub')).toBeTruthy();
    expect(screen.getByText('Campus Mini Mart')).toBeTruthy();
    expect(screen.getByText('Student Relaxation Centre')).toBeTruthy();
    expect(screen.queryByText('Central Library')).toBeNull();
    expect(screen.queryByText('Main Building')).toBeNull();
    expect(screen.getByRole('tab', {
      name: 'CBT centre (1)',
    })).toBeTruthy();
    expect(screen.getByRole('link', {
      name: /Main CBT Centre/,
    }).getAttribute('href')).toBe('/location/place-cbt');
  });

  it('filters essential locations when a category tab is selected', async () => {
    render(<EssentialsDirectory />);

    await screen.findByText('Main CBT Centre');

    fireEvent.click(screen.getByRole('tab', {
      name: 'Mini mart (1)',
    }));

    expect(screen.getByText('Campus Mini Mart')).toBeTruthy();
    expect(screen.queryByText('Main CBT Centre')).toBeNull();
    expect(screen.getByRole('tab', {
      name: 'Mini mart (1)',
    }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows an empty state when a school has no essentials', async () => {
    fetchMock.mockResolvedValue(Response.json({
      places: [
        makePlace('place-library', 'Central Library', 'Library'),
      ],
    }));

    render(<EssentialsDirectory />);

    expect(await screen.findByText('No essentials listed yet')).toBeTruthy();
  });
});
