'use client';

import {
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  Building2,
} from 'lucide-react';
import {
  AppBackLink,
} from '@/components/layout/back-link';
import {
  CalmCat,
} from '@/components/cats/calm-cat';
import type {
  StudentDepartment,
  StudentFaculty,
} from '@/lib/student/faculties';

type FacultiesResponse = {
  faculties?: StudentFaculty[];
  departments?: StudentDepartment[];
  error?:
    | string
    | {
      message?: string;
    };
};

type FacultyCardData = {
  faculty: StudentFaculty;
  departments: StudentDepartment[];
};

function readErrorMessage(body: FacultiesResponse | null): string {
  if (typeof body?.error === 'string' && body.error.trim()) {
    return body.error;
  }

  if (
    body?.error
    && typeof body.error !== 'string'
    && body.error.message?.trim()
  ) {
    return body.error.message;
  }

  return 'Could not load faculties.';
}

function FacultyCard({
  departments,
  faculty,
}: FacultyCardData) {
  const departmentNames = departments
    .map((department) => department.name)
    .join(', ');

  return (
    <article className="faculty-directory-card">
      <span
        aria-hidden="true"
        className="faculty-directory-icon"
      >
        <Building2 />
      </span>
      <span className="faculty-directory-copy">
        <strong>{faculty.name}</strong>
        <span>
          {departments.length > 0
            ? departmentNames
            : 'No departments listed yet.'}
        </span>
      </span>
    </article>
  );
}

function FacultySection({
  description,
  faculties,
  title,
}: {
  description: string;
  faculties: FacultyCardData[];
  title: string;
}) {
  if (faculties.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={title}
      className="faculty-directory-section"
    >
      <div className="faculty-directory-heading">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="faculty-directory-grid">
        {faculties.map(({
          departments,
          faculty,
        }) => (
          <FacultyCard
            departments={departments}
            faculty={faculty}
            key={faculty.id}
          />
        ))}
      </div>
    </section>
  );
}

export function FacultyDirectory({
  facultyId,
}: {
  facultyId: string | null;
}) {
  const [facultiesData, setFacultiesData] = useState<
    FacultiesResponse | null
  >(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    setStatus('loading');
    setErrorMessage('');

    fetch('/api/student/faculties', {
      cache: 'no-store',
    })
      .then(async (response) => {
        const body = await response.json()
          .catch(() => null) as FacultiesResponse | null;

        if (!response.ok) {
          throw new Error(readErrorMessage(body));
        }

        return body ?? {
          faculties: [],
          departments: [],
        };
      })
      .then((body) => {
        if (cancelled) {
          return;
        }

        setFacultiesData(body);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Could not load faculties.',
        );
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const sections = useMemo(() => {
    const faculties = facultiesData?.faculties ?? [];
    const departments = facultiesData?.departments ?? [];

    const buildCard = (faculty: StudentFaculty): FacultyCardData => ({
      faculty,
      departments: departments.filter((department) => {
        return department.facultyId === faculty.id;
      }),
    });
    const ownFaculty = facultyId
      ? faculties.find((faculty) => faculty.id === facultyId)
      : undefined;
    const otherFaculties = faculties.filter((faculty) => {
      return faculty.id !== ownFaculty?.id;
    });

    return {
      ownFaculty: ownFaculty ? [buildCard(ownFaculty)] : [],
      otherFaculties: otherFaculties.map(buildCard),
      total: faculties.length,
    };
  }, [
    facultyId,
    facultiesData,
  ]);

  const hasOwnFaculty = sections.ownFaculty.length > 0;

  return (
    <main className="app-screen information-screen campus-collection-screen">
      <div className="detail-page-title">
        <AppBackLink
          href="/home"
          label="Back to home"
        />
        <h1>Faculties</h1>
      </div>
      <p className="campus-collection-description">
        Browse every faculty in your school and the departments under each one.
      </p>

      {status === 'loading' ? (
        <p className="search-status-message">Loading faculties...</p>
      ) : null}

      {status === 'error' ? (
        <section className="search-error-state" role="alert">
          <h2>Could not load faculties</h2>
          <p>{errorMessage}</p>
          <button
            className="outline-action"
            onClick={() => setReloadToken((current) => current + 1)}
            type="button"
          >
            TRY AGAIN
          </button>
        </section>
      ) : null}

      {status === 'ready' && sections.total > 0 ? (
        <div className="faculty-directory">
          <FacultySection
            description="Your department is under this faculty."
            faculties={sections.ownFaculty}
            title="Your faculty"
          />
          <FacultySection
            description="Other faculties in your school."
            faculties={sections.otherFaculties}
            title={hasOwnFaculty ? 'Other faculties' : 'School faculties'}
          />
        </div>
      ) : null}

      {status === 'ready' && sections.total === 0 ? (
        <section className="search-empty-state">
          <CalmCat className="search-empty-avatar" size={96} />
          <h2>No faculties listed yet</h2>
          <p>Your school has not added any faculties yet.</p>
        </section>
      ) : null}
    </main>
  );
}
