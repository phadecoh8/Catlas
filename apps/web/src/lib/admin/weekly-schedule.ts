import {
  parseCsv,
} from '@/lib/admin/csv';
import {
  WEEKDAY_NAMES,
  weeklyScheduleSchema,
  type WeeklyScheduleEntry,
} from '@/lib/weekly-schedule';

const REQUIRED_HEADERS = [
  'day',
  'course_code',
  'course_title',
  'venue',
  'start_time',
] as const;

const ALLOWED_HEADERS = [
  ...REQUIRED_HEADERS,
  'end_time',
  'notes',
];
const ALLOWED_HEADER_SET = new Set<string>(ALLOWED_HEADERS);

const DAY_NUMBERS = new Map(
  WEEKDAY_NAMES.map((day, index) => {
    return [
      day.toLowerCase(),
      index + 1,
    ];
  }),
);

export type ParsedWeeklySchedule = {
  entries: WeeklyScheduleEntry[];
  errors: string[];
  missingHeaders: string[];
};

function normalizeHeader(header: string): string {
  return header.trim()
    .toLowerCase();
}

function dayNumber(value: string): number | null {
  const normalized = value.trim()
    .toLowerCase();
  const numeric = Number(normalized);

  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 7) {
    return numeric;
  }

  const matchingDay = [...DAY_NUMBERS.entries()].find(([day]) => {
    return day.startsWith(normalized) && normalized.length >= 3;
  });

  return matchingDay?.[1] ?? null;
}

export function parseWeeklyScheduleCsv(csv: string): ParsedWeeklySchedule {
  const parsed = parseCsv(csv);
  const headers = parsed.headers.map(normalizeHeader);
  const missingHeaders = REQUIRED_HEADERS.filter((header) => {
    return !headers.includes(header);
  });
  const errors: string[] = [];

  if (new Set(headers).size !== headers.length) {
    errors.push('The CSV contains duplicate column names.');
  }

  const unknownHeaders = headers.filter((header) => {
    return !ALLOWED_HEADER_SET.has(header);
  });

  if (unknownHeaders.length > 0) {
    errors.push(
      `The CSV contains unsupported columns: ${unknownHeaders.join(', ')}.`,
    );
  }

  if (missingHeaders.length > 0 || errors.length > 0) {
    return {
      entries: [],
      errors,
      missingHeaders,
    };
  }

  if (parsed.rows.length === 0) {
    return {
      entries: [],
      errors: [
        'The CSV does not contain any schedule rows.',
      ],
      missingHeaders: [],
    };
  }

  if (parsed.rows.length > 100) {
    return {
      entries: [],
      errors: [
        'A weekly schedule can contain at most 100 classes.',
      ],
      missingHeaders: [],
    };
  }

  const indexes = new Map(
    headers.map((header, index) => {
      return [
        header,
        index,
      ];
    }),
  );
  const entries: WeeklyScheduleEntry[] = [];

  for (const row of parsed.rows) {
    if (row.cells.length !== headers.length) {
      errors.push(
        `Row ${row.rowNumber}: the number of fields does not match the header.`,
      );
      continue;
    }

    const value = (header: string): string => {
      const index = indexes.get(header);

      return index === undefined ? '' : row.cells[index] ?? '';
    };
    const day = dayNumber(value('day'));
    const startTime = value('start_time');
    const endTime = value('end_time') || null;
    const candidate = {
      dayOfWeek: day,
      courseCode: value('course_code'),
      courseTitle: value('course_title'),
      venue: value('venue'),
      startTime,
      endTime,
      notes: value('notes'),
    };

    if (day === null) {
      errors.push(
        `Row ${row.rowNumber}: day must be Monday through Sunday or 1 through 7.`,
      );
      continue;
    }

    const result = weeklyScheduleSchema.element.safeParse(candidate);

    if (!result.success) {
      errors.push(
        `Row ${row.rowNumber}: check the course, venue, time and notes fields.`,
      );
      continue;
    }

    entries.push(result.data);
  }

  return {
    entries,
    errors,
    missingHeaders: [],
  };
}

export function buildWeeklyScheduleTemplate(): string {
  return [
    'day,course_code,course_title,venue,start_time,end_time,notes',
    '',
  ].join('\r\n');
}
