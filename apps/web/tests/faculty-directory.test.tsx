import {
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
  FacultyDirectory,
} from '@/components/location/faculty-directory';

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

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(Response.json({
    faculties: [
      {
        id: 'faculty-engineering',
        name: 'Faculty of Engineering',
      },
      {
        id: 'faculty-science',
        name: 'Faculty of Science',
      },
    ],
    departments: [
      {
        id: 'department-mechanical',
        name: 'Mechanical Engineering',
        facultyId: 'faculty-engineering',
      },
      {
        id: 'department-physics',
        name: 'Physics',
        facultyId: 'faculty-science',
      },
    ],
  }));
  vi.stubGlobal('fetch', fetchMock);
});

describe('faculty directory', () => {
  it('loads signed-in student faculties and separates the own faculty', async () => {
    render(
      <FacultyDirectory
        facultyId="faculty-engineering"
      />,
    );

    expect(await screen.findByText('Your faculty')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/student/faculties',
      {
        cache: 'no-store',
      },
    );
    expect(screen.getByText('Other faculties')).toBeTruthy();
    expect(screen.getByText('Faculty of Engineering')).toBeTruthy();
    expect(screen.getByText('Mechanical Engineering')).toBeTruthy();
    expect(screen.getByText('Faculty of Science')).toBeTruthy();
    expect(screen.getByText('Physics')).toBeTruthy();
  });

  it('lists every returned faculty when no own faculty matches', async () => {
    render(
      <FacultyDirectory
        facultyId={null}
      />,
    );

    expect(await screen.findByText('School faculties')).toBeTruthy();
    expect(screen.queryByText('Your faculty')).toBeNull();
    expect(screen.getByText('Faculty of Engineering')).toBeTruthy();
    expect(screen.getByText('Faculty of Science')).toBeTruthy();
  });

  it('shows the server message when the student is not signed in', async () => {
    fetchMock.mockResolvedValue(Response.json({
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Sign in to view faculties.',
      },
    }, {
      status: 401,
    }));

    render(<FacultyDirectory facultyId={null} />);

    expect(await screen.findByText(
      'Sign in to view faculties.',
    )).toBeTruthy();
  });
});
