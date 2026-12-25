export type StudentListCsvRow = {
  rowNumber: number;
  facultyName: string;
  departmentName: string;
  level: number;
  surname: string;
  firstName: string;
  email: string | null;
  jambRegNo: string | null;
  matricNo: string | null;
};

export type StudentListCsvResult = {
  rows: StudentListCsvRow[];
  errors: string[];
  missingColumns: string[];
};

const REQUIRED_COLUMNS = [
  'faculty',
  'department',
  'level',
  'surname',
  'first_name',
];

const HEADER_ALIASES: Record<string, string> = {
  firstname: 'first_name',
  given_name: 'first_name',
  last_name: 'surname',
  lastname: 'surname',
  jamb: 'jamb_reg_no',
  jamb_number: 'jamb_reg_no',
  jambregno: 'jamb_reg_no',
  matric: 'matric_no',
  matric_number: 'matric_no',
  matricnumber: 'matric_no',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeHeader(value: string): string {
  const cleaned = value
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  return HEADER_ALIASES[cleaned] ?? cleaned;
}

function parseCsvCells(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (inQuotes) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += character;
      }

      continue;
    }

    if (character === '"') {
      inQuotes = true;
      continue;
    }

    if (character === ',') {
      row.push(field);
      field = '';
      continue;
    }

    if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') {
        index += 1;
      }

      row.push(field);
      field = '';
      rows.push(row);
      row = [];
      continue;
    }

    field += character;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => {
    return cells.some((cell) => cell.trim().length > 0);
  });
}

function optionalValue(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? '';

  return trimmed ? trimmed : null;
}

export function parseStudentListCsv(text: string): StudentListCsvResult {
  const cells = parseCsvCells(text);

  if (cells.length === 0) {
    return {
      rows: [],
      errors: ['The CSV file is empty.'],
      missingColumns: REQUIRED_COLUMNS,
    };
  }

  const headers = cells[0].map(normalizeHeader);
  const columnIndex = new Map<string, number>();

  headers.forEach((header, index) => {
    if (header && !columnIndex.has(header)) {
      columnIndex.set(header, index);
    }
  });

  const missingColumns = REQUIRED_COLUMNS.filter((column) => {
    return !columnIndex.has(column);
  });

  if (missingColumns.length > 0) {
    return {
      rows: [],
      errors: [],
      missingColumns,
    };
  }

  const rows: StudentListCsvRow[] = [];
  const errors: string[] = [];
  const maxRows = 5000;

  if (cells.length - 1 > maxRows) {
    return {
      rows: [],
      errors: [`Upload at most ${maxRows} rows at a time.`],
      missingColumns: [],
    };
  }

  cells.slice(1).forEach((line, index) => {
    const rowNumber = index + 2;
    const value = (column: string) => {
      const headerIndex = columnIndex.get(column);

      return headerIndex === undefined
        ? ''
        : (line[headerIndex] ?? '').trim();
    };
    const facultyName = value('faculty');
    const departmentName = value('department');
    const levelValue = value('level');
    const level = Number(levelValue);
    const surname = value('surname');
    const firstName = value('first_name');
    const email = optionalValue(value('email'));
    const jambRegNo = optionalValue(value('jamb_reg_no'));
    const matricNo = optionalValue(value('matric_no'));

    if (!facultyName || !departmentName || !surname || !firstName) {
      errors.push(
        `Row ${rowNumber}: faculty, department, surname and first name are required.`,
      );
      return;
    }

    if (
      !Number.isInteger(level)
      || level < 100
      || level > 800
      || level % 100 !== 0
    ) {
      errors.push(
        `Row ${rowNumber}: level must be 100, 200, 300, 400, 500, 600, 700 or 800.`,
      );
      return;
    }

    if (email && !EMAIL_PATTERN.test(email)) {
      errors.push(`Row ${rowNumber}: email address is invalid.`);
      return;
    }

    if (jambRegNo && jambRegNo.length > 32) {
      errors.push(`Row ${rowNumber}: JAMB registration number is too long.`);
      return;
    }

    if (matricNo && matricNo.length > 32) {
      errors.push(`Row ${rowNumber}: matric number is too long.`);
      return;
    }

    rows.push({
      rowNumber,
      facultyName,
      departmentName,
      level,
      surname,
      firstName,
      email,
      jambRegNo,
      matricNo,
    });
  });

  return {
    rows,
    errors: errors.slice(0, 20),
    missingColumns: [],
  };
}

export type StudentListEntryRow = {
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

export type PendingStudentProfile = {
  id: string;
  school_id: string;
  faculty_id: string;
  department_id: string;
  level: number;
  surname: string;
  first_name: string;
  jamb_reg_no: string | null;
  matric_no: string | null;
  email: string | null;
};

function normalized(value: string | null): string {
  return (value ?? '').trim()
    .toLowerCase();
}

export function profileMatchesEntry(
  profile: PendingStudentProfile,
  entry: StudentListEntryRow,
): boolean {
  if (
    entry.email
    && profile.email
    && normalized(entry.email) === normalized(profile.email)
  ) {
    return true;
  }

  if (
    entry.jamb_reg_no
    && profile.jamb_reg_no
    && normalized(entry.jamb_reg_no) === normalized(profile.jamb_reg_no)
  ) {
    return true;
  }

  if (
    entry.matric_no
    && profile.matric_no
    && normalized(entry.matric_no) === normalized(profile.matric_no)
  ) {
    return true;
  }

  return (
    entry.department_id === profile.department_id
    && entry.level === profile.level
    && normalized(entry.surname) === normalized(profile.surname)
    && normalized(entry.first_name) === normalized(profile.first_name)
  );
}

export function profileMatchesAnyEntry(
  profile: PendingStudentProfile,
  entries: StudentListEntryRow[],
): boolean {
  return entries.some((entry) => {
    return profileMatchesEntry(profile, entry);
  });
}
