'use client';

import {
  useCallback, useEffect, useState,
} from 'react';
import {
  Users,
} from 'lucide-react';
import {
  RoleAdminPageLayout,
  type AdminRoleKey,
} from '@/components/admin/role-admin-shell';

type Student = {
  id: string;
  firstName: string;
  surname: string;
  name: string;
  matricNo: string;
  phone: string;
  level: number | null;
  department: string;
  faculty: string;
};

type StudentDirectoryProps = {
  previewMode: boolean;
  role: AdminRoleKey;
  scopeDescription: string;
  subtitle: string;
  title: string;
};

const LEVELS = [
  100,
  200,
  300,
  400,
  500,
  600,
  700,
  800,
];

function groupByLevel(students: Student[]) {
  const groups = new Map<number, Student[]>();

  for (const level of LEVELS) {
    groups.set(level, []);
  }

  for (const student of students) {
    if (student.level === null) {
      continue;
    }

    const existing = groups.get(student.level) ?? [];
    existing.push(student);
    groups.set(student.level, existing);
  }

  return Array.from(groups.entries())
    .filter(([, items]) => items.length > 0);
}

function StudentTable({
  students,
  showDepartment,
  showFaculty,
}: {
  students: Student[];
  showDepartment: boolean;
  showFaculty: boolean;
}) {
  const columns = [
    'Name',
    'Matric number',
    'Phone',
    'Level',
    ...(showFaculty ? ['Faculty'] : []),
    ...(showDepartment ? ['Department'] : []),
  ];

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <thead className="bg-[var(--color-surface)] text-[var(--color-muted)]">
          <tr>
            {columns.map((column) => (
              <th className="px-4 py-3 font-semibold" key={column}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {students.length === 0 ? (
            <tr>
              <td
                className="px-4 py-8 text-center text-[var(--color-muted)]"
                colSpan={columns.length}
              >
                No students found in this scope.
              </td>
            </tr>
          ) : students.map((student) => (
            <tr
              className="border-t border-[var(--color-border)]"
              key={student.id}
            >
              <td className="px-4 py-3 font-medium">
                {student.name || '-'}
              </td>
              <td className="px-4 py-3">{student.matricNo || '-'}</td>
              <td className="px-4 py-3">{student.phone || '-'}</td>
              <td className="px-4 py-3">
                {student.level ? `${student.level} level` : '-'}
              </td>
              {showFaculty ? (
                <td className="px-4 py-3">{student.faculty || '-'}</td>
              ) : null}
              {showDepartment ? (
                <td className="px-4 py-3">{student.department || '-'}</td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StudentDirectory({
  previewMode,
  role,
  scopeDescription,
  subtitle,
  title,
}: StudentDirectoryProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(!previewMode);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadPage = useCallback(async (cursor?: string) => {
    const params = new URLSearchParams({
      limit: '50',
    });

    if (cursor) {
      params.set('cursor', cursor);
    }

    const response = await fetch(
      `/api/admin/students?${params.toString()}`,
      {
        cache: 'no-store',
      },
    );
    const result = (await response.json()
      .catch(() => null)) as {
        items?: Student[];
        nextCursor?: string | null;
        total?: number;
        error?: {
          message?: string;
        };
      } | null;

    if (!response.ok) {
      throw new Error(
        result?.error?.message ?? 'We could not load the student list.',
      );
    }

    return {
      items: result?.items ?? [],
      nextCursor: result?.nextCursor ?? null,
      total: result?.total ?? 0,
    };
  }, []);

  useEffect(() => {
    if (previewMode) {
      return;
    }

    let active = true;

    async function loadInitial() {
      try {
        const result = await loadPage();

        if (!active) return;
        setStudents(result.items);
        setTotal(result.total);
        setNextCursor(result.nextCursor);
      } catch (error) {
        if (!active) return;
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'We could not load the student list.',
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadInitial();

    return () => {
      active = false;
    };
  }, [loadPage, previewMode]);

  async function loadMore() {
    if (!nextCursor || isLoadingMore) {
      return;
    }

    setIsLoadingMore(true);
    setErrorMessage('');

    try {
      const result = await loadPage(nextCursor);
      setStudents((current) => [
        ...current,
        ...result.items,
      ]);
      setTotal(result.total);
      setNextCursor(result.nextCursor);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'We could not load more students.',
      );
    } finally {
      setIsLoadingMore(false);
    }
  }

  const isDepartmentView = role === 'department';
  const showFaculty = role === 'school';
  const showDepartment = role !== 'governor';
  const levelGroups = isDepartmentView ? groupByLevel(students) : [];

  return (
    <RoleAdminPageLayout
      previewMode={previewMode}
      role={role}
      subtitle={subtitle}
      title={title}
    >
      <section className="mt-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-[var(--font-heading)] text-xl font-bold">
              Students
            </h2>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              {scopeDescription}
            </p>
          </div>
          {!previewMode && !isLoading ? (
            <span className="inline-flex items-center gap-2 text-sm text-[var(--color-muted)]">
              <Users aria-hidden="true" className="h-4 w-4" />
              {students.length} of {total} shown
            </span>
          ) : null}
        </div>

        {previewMode ? (
          <p className="rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
            Student records are not loaded in dashboard preview mode.
          </p>
        ) : isLoading ? (
          <p
            className="rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]"
            role="status"
          >
            Loading students...
          </p>
        ) : errorMessage && students.length === 0 ? (
          <p
            className="rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-error-text)]"
            role="alert"
          >
            {errorMessage}
          </p>
        ) : isDepartmentView ? (
          <div className="grid gap-6">
            {levelGroups.length === 0 ? (
              <p className="rounded-lg border border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">
                No students found in this department yet.
              </p>
            ) : levelGroups.map(([level, items]) => (
              <div key={level}>
                <h3 className="mb-3 font-[var(--font-heading)] text-lg font-bold">
                  Level {level}
                </h3>
                <StudentTable
                  showDepartment={false}
                  showFaculty={false}
                  students={items}
                />
              </div>
            ))}
          </div>
        ) : (
          <StudentTable
            showDepartment={showDepartment}
            showFaculty={showFaculty}
            students={students}
          />
        )}

        {!previewMode && errorMessage && students.length > 0 ? (
          <p
            className="mt-4 text-sm text-[var(--color-error-text)]"
            role="alert"
          >
            {errorMessage}
          </p>
        ) : null}

        {!previewMode && nextCursor ? (
          <div className="mt-5">
            <button
              className="min-h-10 rounded-md border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface)]"
              disabled={isLoadingMore}
              onClick={() => void loadMore()}
              type="button"
            >
              {isLoadingMore ? 'Loading...' : 'Load more students'}
            </button>
          </div>
        ) : null}
      </section>
    </RoleAdminPageLayout>
  );
}
