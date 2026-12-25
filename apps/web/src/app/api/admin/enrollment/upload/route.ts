import {
  apiError,
} from '@/lib/api/errors';
import {
  parseStudentListCsv,
} from '@/lib/admin/enrollment';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  requireSchoolApiAccess,
} from '@/lib/admin/school-route';
import {
  writeAuditEntry,
} from '@/lib/audit/server';
import {
  getSupabaseAdminConfig,
  type SupabaseConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const MAX_FILE_BYTES = 1024 * 1024;
const MAX_SCAN_BYTES = 2 * 1024 * 1024;

type FacultyRow = {
  id: string;
  name: string;
};

type DepartmentRow = {
  id: string;
  faculty_id: string;
  name: string;
};

type EntryRow = {
  id: string;
  school_id: string;
  department_id: string;
  level: number;
  surname: string;
  first_name: string;
  email: string | null;
  jamb_reg_no: string | null;
  matric_no: string | null;
};

type PendingProfileRow = {
  id: string;
  school_id: string;
  faculty_id: string;
  department_id: string;
  level: number;
  surname: string;
  first_name: string;
  jamb_reg_no: string | null;
  matric_no: string | null;
};

type NewEntry = {
  school_id: string;
  faculty_id: string;
  department_id: string;
  level: number;
  surname: string;
  first_name: string;
  email: string | null;
  jamb_reg_no: string | null;
  matric_no: string | null;
  uploaded_by: string;
};

function normalizeName(value: string): string {
  return value.trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function normalizeValue(value: string | null): string {
  return (value ?? '').trim()
    .toLowerCase();
}

function entryKeys(entry: {
  department_id: string;
  level: number;
  surname: string;
  first_name: string;
  email: string | null;
  jamb_reg_no: string | null;
  matric_no: string | null;
}): string[] {
  const keys = [
    `name:${entry.department_id}:${entry.level}:` +
    `${normalizeValue(entry.surname)}:${normalizeValue(entry.first_name)}`,
  ];
  const email = normalizeValue(entry.email);
  const jamb = normalizeValue(entry.jamb_reg_no);
  const matric = normalizeValue(entry.matric_no);

  if (email) {
    keys.push(`email:${email}`);
  }

  if (jamb) {
    keys.push(`jamb:${jamb}`);
  }

  if (matric) {
    keys.push(`matric:${matric}`);
  }

  return keys;
}

async function readCsv(request: Request):
Promise<
    | {
      ok: true;
      csv: string;
    }
    | {
      ok: false;
      response: Response;
    }
> {
  const contentType = request.headers.get('content-type') ?? '';

  try {
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');

      if (!(file instanceof File)) {
        return {
          ok: false,
          response: apiError(
            400,
            'INVALID_INPUT',
            'Choose a CSV file to upload.',
          ),
        };
      }

      if (file.size > MAX_FILE_BYTES) {
        return {
          ok: false,
          response: apiError(
            400,
            'FILE_TOO_LARGE',
            'Upload a CSV file smaller than 1 MB.',
          ),
        };
      }

      return {
        ok: true,
        csv: await file.text(),
      };
    }

    const payload = (await request.json()) as {
      csv?: unknown;
    };

    if (typeof payload?.csv !== 'string') {
      return {
        ok: false,
        response: apiError(
          400,
          'INVALID_INPUT',
          'Upload a CSV file to continue.',
        ),
      };
    }

    if (payload.csv.length > MAX_SCAN_BYTES) {
      return {
        ok: false,
        response: apiError(
          400,
          'FILE_TOO_LARGE',
          'Upload a CSV file smaller than 1 MB.',
        ),
      };
    }

    return {
      ok: true,
      csv: payload.csv,
    };
  } catch {
    return {
      ok: false,
      response: apiError(
        400,
        'INVALID_INPUT',
        'Upload a CSV file to continue.',
      ),
    };
  }
}

async function loadAuthEmails(
  config: SupabaseConfig,
): Promise<Map<string, string>> {
  const emails = new Map<string, string>();

  for (let page = 1; page <= 10; page += 1) {
    let response: Response;

    try {
      response = await fetch(
        `${config.url}/auth/v1/admin/users?page=${page}&per_page=1000`,
        {
          headers: adminRestHeaders(config),
          cache: 'no-store',
          signal: AbortSignal.timeout(12_000),
        },
      );
    } catch {
      return emails;
    }

    if (!response.ok) {
      return emails;
    }

    const payload = (await response.json()) as {
      users?: Array<{
        id?: string;
        email?: string;
      }>;
      data?: {
        users?: Array<{
          id?: string;
          email?: string;
        }>;
      };
    };
    const users = payload.users ?? payload.data?.users ?? [];

    for (const user of users) {
      if (user.id && user.email) {
        emails.set(user.id, user.email.toLowerCase());
      }
    }

    if (users.length < 1000) {
      break;
    }
  }

  return emails;
}

async function insertEntries(
  config: SupabaseConfig,
  entries: NewEntry[],
): Promise<boolean> {
  for (let index = 0; index < entries.length; index += 500) {
    const chunk = entries.slice(index, index + 500);
    let response: Response;

    try {
      response = await fetch(
        `${config.url}/rest/v1/student_list_entries`,
        {
          method: 'POST',
          headers: adminRestHeaders(config, {
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
          }),
          body: JSON.stringify(chunk),
          cache: 'no-store',
          signal: AbortSignal.timeout(20_000),
        },
      );
    } catch {
      return false;
    }

    if (!response.ok) {
      return false;
    }
  }

  return true;
}

export async function POST(request: Request) {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'ENROLLMENT_NOT_CONFIGURED',
      'Enrollment review is not configured yet.',
    );
  }

  const access = await requireSchoolApiAccess();

  if (!access.ok) {
    return access.response;
  }

  const csvInput = await readCsv(request);

  if (!csvInput.ok) {
    return csvInput.response;
  }

  const parsed = parseStudentListCsv(csvInput.csv);

  if (parsed.missingColumns.length > 0) {
    return Response.json(
      {
        error: {
          code: 'MISSING_COLUMNS',
          message:
            'The CSV is missing required columns: ' +
            `${parsed.missingColumns.join(', ')}.`,
        },
        details: [],
      },
      {
        status: 422,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  if (parsed.rows.length === 0) {
    return Response.json(
      {
        error: {
          code: 'NO_ROWS',
          message: parsed.errors[0]
            ?? 'The CSV does not contain any student rows.',
        },
        details: parsed.errors,
      },
      {
        status: 422,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  if (parsed.errors.length > 0) {
    return Response.json(
      {
        error: {
          code: 'INVALID_ROWS',
          message: 'Fix the CSV row errors before uploading the list.',
        },
        details: parsed.errors,
      },
      {
        status: 422,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  const facultyParams = new URLSearchParams({
    select: 'id,name',
    school_id: `eq.${access.schoolId}`,
    is_active: 'eq.true',
    limit: '1000',
  });
  const departmentParams = new URLSearchParams({
    select: 'id,faculty_id,name',
    school_id: `eq.${access.schoolId}`,
    is_active: 'eq.true',
    limit: '5000',
  });
  let facultiesResponse: Response;
  let departmentsResponse: Response;

  try {
    [facultiesResponse, departmentsResponse] = await Promise.all([
      fetch(
        `${config.url}/rest/v1/faculties?${facultyParams.toString()}`,
        {
          headers: adminRestHeaders(config),
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
        },
      ),
      fetch(
        `${config.url}/rest/v1/departments?${departmentParams.toString()}`,
        {
          headers: adminRestHeaders(config),
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
        },
      ),
    ]);
  } catch {
    return apiError(
      503,
      'ENROLLMENT_UNAVAILABLE',
      'Enrollment review is unavailable right now.',
    );
  }

  if (!facultiesResponse.ok || !departmentsResponse.ok) {
    return apiError(
      502,
      'ENROLLMENT_QUERY_FAILED',
      'We could not load your school structure.',
    );
  }

  const faculties = (await facultiesResponse.json()) as FacultyRow[];
  const departments = (await departmentsResponse.json()) as DepartmentRow[];
  const facultyById = new Map(
    faculties.map((faculty) => {
      return [
        faculty.id,
        normalizeName(faculty.name),
      ];
    }),
  );
  const departmentLookup = new Map<string, string>();

  for (const department of departments) {
    const facultyName = facultyById.get(department.faculty_id);

    if (!facultyName) {
      continue;
    }

    departmentLookup.set(
      `${facultyName}|${normalizeName(department.name)}`,
      department.id,
    );
  }

  const rowErrors: string[] = [];
  const resolvedRows: NewEntry[] = [];

  for (const row of parsed.rows) {
    const departmentId = departmentLookup.get(
      `${normalizeName(row.facultyName)}|${normalizeName(row.departmentName)}`,
    );

    if (!departmentId) {
      rowErrors.push(
        `Row ${row.rowNumber}: faculty or department was not found in ` +
        'your school.',
      );
      continue;
    }

    const facultyId = departments.find((department) => {
      return department.id === departmentId;
    })?.faculty_id;

    if (!facultyId) {
      rowErrors.push(
        `Row ${row.rowNumber}: department faculty could not be resolved.`,
      );
      continue;
    }

    resolvedRows.push({
      school_id: access.schoolId,
      faculty_id: facultyId,
      department_id: departmentId,
      level: row.level,
      surname: row.surname,
      first_name: row.firstName,
      email: row.email?.toLowerCase() ?? null,
      jamb_reg_no: row.jambRegNo,
      matric_no: row.matricNo,
      uploaded_by: access.session.user.id,
    });
  }

  if (rowErrors.length > 0) {
    return Response.json(
      {
        error: {
          code: 'INVALID_ROWS',
          message: 'Fix the CSV row errors before uploading the list.',
        },
        details: rowErrors.slice(0, 20),
      },
      {
        status: 422,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  const existingParams = new URLSearchParams({
    select:
      'id,school_id,department_id,level,surname,first_name,email,' +
      'jamb_reg_no,matric_no',
    school_id: `eq.${access.schoolId}`,
    limit: '10000',
  });
  let existingResponse: Response;

  try {
    existingResponse = await fetch(
      `${config.url}/rest/v1/student_list_entries?` +
      existingParams.toString(),
      {
        headers: adminRestHeaders(config),
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
  } catch {
    return apiError(
      503,
      'ENROLLMENT_UNAVAILABLE',
      'Enrollment review is unavailable right now.',
    );
  }

  if (!existingResponse.ok) {
    return apiError(
      502,
      'ENROLLMENT_QUERY_FAILED',
      'We could not check existing student list entries.',
    );
  }

  const existingEntries = (await existingResponse.json()) as EntryRow[];
  const seenKeys = new Set<string>();

  for (const entry of existingEntries) {
    for (const key of entryKeys(entry)) {
      seenKeys.add(key);
    }
  }

  const newEntries: NewEntry[] = [];
  let duplicates = 0;

  for (const entry of resolvedRows) {
    const keys = entryKeys(entry);
    const isDuplicate = keys.some((key) => seenKeys.has(key));

    if (isDuplicate) {
      duplicates += 1;
      continue;
    }

    keys.forEach((key) => {
      seenKeys.add(key);
    });
    newEntries.push(entry);
  }

  if (newEntries.length > 0) {
    const inserted = await insertEntries(config, newEntries);

    if (!inserted) {
      return apiError(
        502,
        'ENROLLMENT_UPLOAD_FAILED',
        'We could not save the student list. Try again later.',
      );
    }
  }

  const logged = await writeAuditEntry({
    category: 'enrollment',
    schoolId: access.schoolId,
    actorRole: access.session.user.role,
    actorId: access.session.user.id,
    action: 'enrollment.list_uploaded',
    summary:
      `Uploaded student list with ${newEntries.length} new entries`,
  });

  if (!logged) {
    console.error('Audit write failed', {
      action: 'enrollment.list_uploaded',
    });
  }

  let autoAccepted = 0;
  let warning = '';
  const entryParams = new URLSearchParams({
    select:
      'id,school_id,department_id,level,surname,first_name,email,' +
      'jamb_reg_no,matric_no',
    school_id: `eq.${access.schoolId}`,
    limit: '10000',
  });
  const pendingParams = new URLSearchParams({
    select:
      'id,school_id,faculty_id,department_id,level,surname,first_name,' +
      'jamb_reg_no,matric_no',
    school_id: `eq.${access.schoolId}`,
    role: 'eq.student',
    enrollment_status: 'eq.pending',
    limit: '5000',
  });

  try {
    const [entriesResponse, pendingResponse, emailMap] = await Promise.all([
      fetch(
        `${config.url}/rest/v1/student_list_entries?${entryParams.toString()}`,
        {
          headers: adminRestHeaders(config),
          cache: 'no-store',
          signal: AbortSignal.timeout(12_000),
        },
      ),
      fetch(
        `${config.url}/rest/v1/profiles?${pendingParams.toString()}`,
        {
          headers: adminRestHeaders(config),
          cache: 'no-store',
          signal: AbortSignal.timeout(12_000),
        },
      ),
      loadAuthEmails(config),
    ]);

    if (entriesResponse.ok && pendingResponse.ok) {
      const entries = (await entriesResponse.json()) as EntryRow[];
      const pending = (await pendingResponse.json()) as PendingProfileRow[];
      const matched = pending.filter((profile) => {
        const email = emailMap.get(profile.id) ?? null;

        return entries.some((entry) => {
          if (
            entry.email
            && email
            && normalizeValue(entry.email) === normalizeValue(email)
          ) {
            return true;
          }

          if (
            entry.jamb_reg_no
            && profile.jamb_reg_no
            && normalizeValue(entry.jamb_reg_no)
              === normalizeValue(profile.jamb_reg_no)
          ) {
            return true;
          }

          if (
            entry.matric_no
            && profile.matric_no
            && normalizeValue(entry.matric_no)
              === normalizeValue(profile.matric_no)
          ) {
            return true;
          }

          return (
            entry.department_id === profile.department_id
            && entry.level === profile.level
            && normalizeValue(entry.surname)
              === normalizeValue(profile.surname)
            && normalizeValue(entry.first_name)
              === normalizeValue(profile.first_name)
          );
        });
      });
      const reviewedAt = new Date().toISOString();

      for (let index = 0; index < matched.length; index += 80) {
        const chunk = matched.slice(index, index + 80);
        const idList = chunk.map((profile) => profile.id)
          .join(',');
        const updateParams = new URLSearchParams({
          id: `in.(${idList})`,
          school_id: `eq.${access.schoolId}`,
          role: 'eq.student',
        });
        const updateResponse = await fetch(
          `${config.url}/rest/v1/profiles?${updateParams.toString()}`,
          {
            method: 'PATCH',
            headers: adminRestHeaders(config, {
              'Content-Type': 'application/json',
              Prefer: 'return=minimal',
            }),
            body: JSON.stringify({
              enrollment_status: 'accepted',
              reviewed_by: access.session.user.id,
              reviewed_at: reviewedAt,
            }),
            cache: 'no-store',
            signal: AbortSignal.timeout(12_000),
          },
        );

        if (!updateResponse.ok) {
          warning =
            'Student list saved, but matching pending students could not ' +
            'be auto-accepted. Review them manually.';
          autoAccepted = 0;
          break;
        }

        autoAccepted += chunk.length;
      }
    } else {
      warning =
        'Student list saved, but matching pending students could not be ' +
        'auto-accepted. Review them manually.';
    }
  } catch {
    warning =
      'Student list saved, but matching pending students could not be ' +
      'auto-accepted. Review them manually.';
  }

  return Response.json(
    {
      parsed: parsed.rows.length,
      inserted: newEntries.length,
      duplicates,
      autoAccepted,
      warning,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
