import {
  adminRestHeaders,
} from '@/lib/admin/places';
import type {
  SupabaseConfig,
} from '@/lib/supabase/config';

export type StudentFaculty = {
  id: string;
  name: string;
};

export type StudentDepartment = {
  id: string;
  name: string;
  facultyId: string;
};

export type StudentFacultiesData = {
  faculties: StudentFaculty[];
  departments: StudentDepartment[];
};

export type StudentFacultiesLoadResult =
  | {
    ok: true;
    data: StudentFacultiesData;
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  };

type FacultyRow = {
  id: string;
  name: string;
};

type DepartmentRow = {
  id: string;
  name: string;
  faculty_id: string;
};

async function fetchSchoolRows<
  T,
>(
  config: SupabaseConfig,
  table: string,
  select: string,
  schoolId: string,
): Promise<
  | {
    ok: true;
    rows: T[];
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  }
> {
  const params = new URLSearchParams({
    select,
    school_id: `eq.${schoolId}`,
    is_active: 'eq.true',
    order: 'name.asc,id.asc',
    limit: '500',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/${table}?${params.toString()}`,
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return {
      ok: false,
      error: 'unavailable',
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: 'query_failed',
    };
  }

  const rows = (await response.json()) as T[];

  return {
    ok: true,
    rows,
  };
}

export async function loadStudentFaculties(
  config: SupabaseConfig,
  schoolId: string,
): Promise<StudentFacultiesLoadResult> {
  const [
    facultiesResult,
    departmentsResult,
  ] = await Promise.all([
    fetchSchoolRows<FacultyRow>(
      config,
      'faculties',
      'id,name',
      schoolId,
    ),
    fetchSchoolRows<DepartmentRow>(
      config,
      'departments',
      'id,name,faculty_id',
      schoolId,
    ),
  ]);

  if (!facultiesResult.ok) {
    return facultiesResult;
  }

  if (!departmentsResult.ok) {
    return departmentsResult;
  }

  const faculties = facultiesResult.rows.map((row) => {
    return {
      id: row.id,
      name: row.name,
    };
  });
  const facultyIds = new Set(faculties.map((faculty) => {
    return faculty.id;
  }));
  const departments = departmentsResult.rows
    .filter((row) => {
      return facultyIds.has(row.faculty_id);
    })
    .map((row) => {
      return {
        id: row.id,
        name: row.name,
        facultyId: row.faculty_id,
      };
    });

  return {
    ok: true,
    data: {
      faculties,
      departments,
    },
  };
}
