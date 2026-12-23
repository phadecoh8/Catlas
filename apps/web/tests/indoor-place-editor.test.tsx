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

vi.mock('next/navigation', () => {
  return {
    usePathname: () => '/admin/school/indoor-places',
  };
});

vi.mock('@/lib/auth/client', () => {
  return {
    signOut: vi.fn(),
  };
});

import {
  IndoorPlaceEditor,
} from '@/components/admin/indoor-place-editor';

const schoolBuildingId = '44444444-4444-4444-8444-444444444444';
const existingPlaceId = '66666666-6666-4666-8666-666666666666';
const newPlaceId = '77777777-7777-4777-8777-777777777777';

const fetchMock = vi.fn();

function existingIndoorPlace() {
  return {
    id: existingPlaceId,
    buildingId: schoolBuildingId,
    buildingName: 'Test Building',
    floor: 'Ground floor',
    name: 'Room B12',
    type: 'Classroom',
    description: 'MTH 101 classroom',
    photoUrl: null,
    photoPublicId: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation((input: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';

    if (input === '/api/admin/buildings' && method === 'GET') {
      return Promise.resolve(Response.json({
        buildings: [
          {
            id: schoolBuildingId,
            name: 'Test Building',
          },
        ],
      }));
    }

    if (input === '/api/admin/indoor-places' && method === 'GET') {
      return Promise.resolve(Response.json({
        indoorPlaces: [
          existingIndoorPlace(),
        ],
      }));
    }

    if (input === '/api/admin/indoor-places' && method === 'POST') {
      return Promise.resolve(Response.json({
        indoorPlace: {
          ...existingIndoorPlace(),
          id: newPlaceId,
          floor: 'First floor',
          name: 'Lab 2',
          type: 'Laboratory',
          description: '',
        },
      }, {
        status: 201,
      }));
    }

    return Promise.resolve(Response.json({
      error: {
        message: 'Not found.',
      },
    }, {
      status: 404,
    }));
  });
  vi.stubGlobal('fetch', fetchMock);
});

describe('indoor place editor', () => {
  it('lists the school indoor places with building, floor and type', async () => {
    render(<IndoorPlaceEditor />);

    expect(await screen.findByText('Room B12')).toBeTruthy();
    expect(screen.getByText(
      'Test Building - Ground floor - Classroom',
    )).toBeTruthy();
    expect(screen.getByText('MTH 101 classroom')).toBeTruthy();
  });

  it('adds an indoor place inside a building', async () => {
    render(<IndoorPlaceEditor />);

    await screen.findByText('Room B12');
    fireEvent.change(screen.getByLabelText(/^Building/), {
      target: {
        value: schoolBuildingId,
      },
    });
    fireEvent.change(screen.getByLabelText(/^Floor/), {
      target: {
        value: 'First floor',
      },
    });
    fireEvent.change(screen.getByLabelText(/Room or place name/), {
      target: {
        value: 'Lab 2',
      },
    });
    fireEvent.change(screen.getByLabelText(/^Type/), {
      target: {
        value: 'Laboratory',
      },
    });
    fireEvent.click(screen.getByRole('button', {
      name: 'Add indoor place',
    }));

    expect(await screen.findByText('Indoor place added.')).toBeTruthy();
    expect(screen.getByText('Lab 2')).toBeTruthy();

    const postCall = fetchMock.mock.calls.find(([, init]) => {
      return (init as RequestInit | undefined)?.method === 'POST';
    });

    expect(postCall).toBeTruthy();
    expect(JSON.parse(String((postCall?.[1] as RequestInit).body)))
      .toMatchObject({
        buildingId: schoolBuildingId,
        floor: 'First floor',
        name: 'Lab 2',
        type: 'Laboratory',
      });
  });

  it('shows a preview message instead of loading data', () => {
    render(<IndoorPlaceEditor previewMode />);

    expect(screen.getByText(
      'Campus indoor places are not loaded in dashboard preview mode.',
    )).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
