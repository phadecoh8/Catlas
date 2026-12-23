import {
  z,
} from 'zod';
import {
  adminRestHeaders,
} from '@/lib/admin/places';
import {
  neutralizeCsvCell,
  parseCsv,
  type ParsedCsvRow,
} from '@/lib/admin/csv';
import type {
  SupabaseConfig,
} from '@/lib/supabase/config';

export const BULK_IMPORT_MAX_BYTES = 1024 * 1024;
export const BULK_IMPORT_KINDS = [
  'buildings',
  'locations',
  'indoor-places',
] as const;

export type BulkImportKind = typeof BULK_IMPORT_KINDS[number];

export const IMPORT_HEADERS: Record<BulkImportKind, string[]> = {
  buildings: [
    'name',
    'description',
    'lat',
    'lng',
    'opening_hours',
  ],
  locations: [
    'building_name',
    'name',
    'category',
    'description',
    'lat',
    'lng',
    'visitor_accessible',
  ],
  'indoor-places': [
    'building_name',
    'floor',
    'name',
    'type',
    'description',
  ],
};

export function isBulkImportKind(value: string): value is BulkImportKind {
  return (BULK_IMPORT_KINDS as readonly string[]).includes(value);
}

export function buildTemplateCsv(kind: BulkImportKind): string {
  return `${IMPORT_HEADERS[kind].join(',')}\r\n`;
}

function textField(maxLength: number, required = false) {
  const base = z.preprocess((raw) => {
    return raw === null || raw === undefined ? '' : raw;
  }, required
    ? z.string()
      .trim()
      .min(1, 'This field is required.')
      .max(maxLength, `Use ${maxLength} characters or fewer.`)
    : z.string()
      .trim()
      .max(maxLength, `Use ${maxLength} characters or fewer.`));

  return base.transform((value) => {
    return value || null;
  });
}

function coordinateField(minimum: number, maximum: number) {
  return z.preprocess((raw) => {
    if (raw === null || raw === undefined) {
      return null;
    }

    if (typeof raw === 'number') {
      return raw;
    }

    const value = typeof raw === 'string' ? raw.trim() : '';

    if (value === '') {
      return null;
    }

    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : value;
  }, z.number({
    message: 'Enter a number or leave empty.',
  })
    .min(minimum, `Use a number from ${minimum} to ${maximum}.`)
    .max(maximum, `Use a number from ${minimum} to ${maximum}.`)
    .nullable());
}

function booleanField() {
  return z.preprocess((raw) => {
    if (typeof raw === 'boolean') {
      return raw;
    }

    const value = typeof raw === 'string'
      ? raw.trim()
        .toLowerCase()
      : '';

    if (value === '' || value === 'false' || value === 'no' || value === '0') {
      return false;
    }

    if (value === 'true' || value === 'yes' || value === '1') {
      return true;
    }

    return raw;
  }, z.boolean({
    message: 'Use true or false.',
  }));
}

const buildingRowSchema = z.object({
  name: textField(120, true),
  description: textField(2000),
  lat: coordinateField(-90, 90),
  lng: coordinateField(-180, 180),
  opening_hours: textField(200),
})
  .refine((row) => {
    return (row.lat === null) === (row.lng === null);
  }, {
    message: 'Add both latitude and longitude, or leave both empty.',
    path: [
      'lat',
    ],
  });

const locationRowSchema = z.object({
  building_name: textField(120, true),
  name: textField(120, true),
  category: textField(80),
  description: textField(2000),
  lat: coordinateField(-90, 90),
  lng: coordinateField(-180, 180),
  visitor_accessible: booleanField(),
})
  .refine((row) => {
    return (row.lat === null) === (row.lng === null);
  }, {
    message: 'Add both latitude and longitude, or leave both empty.',
    path: [
      'lat',
    ],
  });

const indoorPlaceRowSchema = z.object({
  building_name: textField(120, true),
  floor: textField(80, true),
  name: textField(120, true),
  type: textField(80),
  description: textField(2000),
});

export type ImportFieldError = {
  field: string;
  message: string;
};

export type ImportPreviewRow = {
  rowNumber: number;
  values: Record<string, unknown>;
  errors: ImportFieldError[];
  valid: boolean;
};

export type ImportPreview = {
  rows: ImportPreviewRow[];
  totalRows: number;
  validRows: number;
  hasErrors: boolean;
};

export type BuildingNameMap = Map<string, string[]>;

export type BuildingMapResult =
  | {
    ok: true;
    buildings: BuildingNameMap;
  }
  | {
    ok: false;
    error: 'unavailable' | 'query_failed';
  };

type BuildingNameRow = {
  id: string;
  name: string;
};

export async function loadBuildingNameMap(
  config: SupabaseConfig,
  schoolId: string,
): Promise<BuildingMapResult> {
  const params = new URLSearchParams({
    select: 'id,name',
    school_id: `eq.${schoolId}`,
    order: 'name.asc,id.asc',
    limit: '1000',
  });
  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/buildings?${params.toString()}`,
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

  const rows = (await response.json()) as BuildingNameRow[];
  const buildings: BuildingNameMap = new Map();

  for (const row of rows) {
    const key = row.name.trim()
      .toLowerCase();
    const current = buildings.get(key) ?? [];

    current.push(row.id);
    buildings.set(key, current);
  }

  return {
    ok: true,
    buildings,
  };
}

export type CsvStructureResult =
  | {
    ok: true;
    rows: ParsedCsvRow[];
  }
  | {
    ok: false;
    code: string;
    message: string;
  };

export function readImportRows(
  kind: BulkImportKind,
  csv: string,
): CsvStructureResult {
  if (Buffer.byteLength(csv, 'utf8') > BULK_IMPORT_MAX_BYTES) {
    return {
      ok: false,
      code: 'FILE_TOO_LARGE',
      message: 'Upload a CSV file that is 1 MB or smaller.',
    };
  }

  const parsed = parseCsv(csv);
  const expected = IMPORT_HEADERS[kind];

  if (parsed.headers.length === 0) {
    return {
      ok: false,
      code: 'INVALID_FILE',
      message: 'The CSV file is empty. Download the template and try again.',
    };
  }

  const matches = parsed.headers.length === expected.length
    && expected.every((header, index) => {
      return parsed.headers[index] === header;
    });

  if (!matches) {
    return {
      ok: false,
      code: 'INVALID_HEADERS',
      message: `Use the template header row: ${expected.join(',')}.`,
    };
  }

  if (parsed.rows.length === 0) {
    return {
      ok: false,
      code: 'NO_ROWS',
      message: 'The CSV file has no data rows.',
    };
  }

  if (parsed.rows.length > 1000) {
    return {
      ok: false,
      code: 'TOO_MANY_ROWS',
      message: 'Import 1,000 rows or fewer at a time.',
    };
  }

  return {
    ok: true,
    rows: parsed.rows,
  };
}

function issueErrors(
  issues: z.ZodIssue[],
  fields: string[],
): ImportFieldError[] {
  const seen = new Set<string>();
  const errors: ImportFieldError[] = [];

  for (const issue of issues) {
    const field = String(issue.path[0] ?? fields[0] ?? 'row');

    if (seen.has(field)) {
      continue;
    }

    seen.add(field);
    errors.push({
      field,
      message: issue.message,
    });
  }

  return errors;
}

function valuesRecord(
  fields: string[],
  cells: string[],
): Record<string, unknown> {
  const values: Record<string, unknown> = {
  };

  fields.forEach((field, index) => {
    values[field] = cells[index] ?? '';
  });

  return values;
}

function schemaForKind(kind: BulkImportKind) {
  if (kind === 'buildings') {
    return buildingRowSchema;
  }

  if (kind === 'locations') {
    return locationRowSchema;
  }

  return indoorPlaceRowSchema;
}

function buildingError(
  buildingName: unknown,
  buildings: BuildingNameMap,
): string | null {
  const key = String(buildingName ?? '').trim()
    .toLowerCase();

  if (!key) {
    return null;
  }

  const matches = buildings.get(key) ?? [];

  if (matches.length === 0) {
    return 'No building in your school has this name.';
  }

  if (matches.length > 1) {
    return 'More than one building has this name. Rename them first.';
  }

  return null;
}

export function validateImportRows(
  kind: BulkImportKind,
  rawRows: ParsedCsvRow[],
  buildings: BuildingNameMap,
): ImportPreview {
  const fields = IMPORT_HEADERS[kind];
  const schema = schemaForKind(kind);
  const rows: ImportPreviewRow[] = [];
  let validRows = 0;

  for (const rawRow of rawRows) {
    const cells = rawRow.cells.map((cell) => {
      return neutralizeCsvCell(cell);
    });
    const values = valuesRecord(fields, cells);

    if (cells.length !== fields.length) {
      rows.push({
        rowNumber: rawRow.rowNumber,
        values,
        errors: [
          {
            field: 'row',
            message: `Expected ${fields.length} columns, found ${cells.length}.`,
          },
        ],
        valid: false,
      });
      continue;
    }

    const parsed = schema.safeParse(values);
    const errors = parsed.success
      ? []
      : issueErrors(parsed.error.issues, fields);

    if (
      kind !== 'buildings'
      && !errors.some((error) => {
        return error.field === 'building_name';
      })
    ) {
      const buildingIssue = buildingError(
        values.building_name,
        buildings,
      );

      if (buildingIssue) {
        errors.push({
          field: 'building_name',
          message: buildingIssue,
        });
      }
    }

    const valid = errors.length === 0;

    if (valid) {
      validRows += 1;
    }

    rows.push({
      rowNumber: rawRow.rowNumber,
      values: parsed.success ? parsed.data : values,
      errors,
      valid,
    });
  }

  return {
    rows,
    totalRows: rows.length,
    validRows,
    hasErrors: validRows !== rows.length,
  };
}

export type ImportRequestResult =
  | {
    ok: true;
    kind: BulkImportKind;
    csv: string;
  }
  | {
    ok: false;
    status: number;
    code: string;
    message: string;
  };

export async function readBulkImportRequest(
  request: Request,
): Promise<ImportRequestResult> {
  const contentType = request.headers.get('content-type') ?? '';

  if (contentType.includes('multipart/form-data')) {
    let form: FormData;

    try {
      form = await request.formData();
    } catch {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_INPUT',
        message: 'Choose a CSV file and try again.',
      };
    }

    const rawKind = form.get('kind');
    const file = form.get('file');
    const kind = typeof rawKind === 'string' ? rawKind : '';

    if (!isBulkImportKind(kind)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_INPUT',
        message: 'Choose a supported import type.',
      };
    }

    if (!(file instanceof File)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_INPUT',
        message: 'Choose a CSV file to upload.',
      };
    }

    if (file.size > BULK_IMPORT_MAX_BYTES) {
      return {
        ok: false,
        status: 413,
        code: 'FILE_TOO_LARGE',
        message: 'Upload a CSV file that is 1 MB or smaller.',
      };
    }

    return {
      ok: true,
      kind,
      csv: await file.text(),
    };
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      message: 'Choose a CSV file and try again.',
    };
  }

  if (!payload || typeof payload !== 'object') {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      message: 'Choose a CSV file and try again.',
    };
  }

  const candidate = payload as {
    kind?: unknown;
    csv?: unknown;
  };
  const kind = typeof candidate.kind === 'string' ? candidate.kind : '';

  if (!isBulkImportKind(kind)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      message: 'Choose a supported import type.',
    };
  }

  if (typeof candidate.csv !== 'string') {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      message: 'Choose a CSV file to upload.',
    };
  }

  if (Buffer.byteLength(candidate.csv, 'utf8') > BULK_IMPORT_MAX_BYTES) {
    return {
      ok: false,
      status: 413,
      code: 'FILE_TOO_LARGE',
      message: 'Upload a CSV file that is 1 MB or smaller.',
    };
  }

  return {
    ok: true,
    kind,
    csv: candidate.csv,
  };
}

export function buildImportRecords(
  kind: BulkImportKind,
  rows: ImportPreviewRow[],
  buildings: BuildingNameMap,
  schoolId: string,
): Array<Record<string, unknown>> {
  if (kind === 'buildings') {
    return rows.map((row) => {
      const values = buildingRowSchema.parse(row.values);

      return {
        school_id: schoolId,
        name: values.name,
        description: values.description,
        lat: values.lat,
        lng: values.lng,
        opening_hours: values.opening_hours,
      };
    });
  }

  if (kind === 'locations') {
    return rows.map((row) => {
      const values = locationRowSchema.parse(row.values);
      const buildingId = buildings.get(
        values.building_name?.trim()
          .toLowerCase() ?? '',
      )?.[0];

      if (!buildingId) {
        throw new Error('Building could not be resolved.');
      }

      return {
        school_id: schoolId,
        building_id: buildingId,
        name: values.name,
        category: values.category,
        description: values.description,
        lat: values.lat,
        lng: values.lng,
        visitor_accessible: values.visitor_accessible,
      };
    });
  }

  return rows.map((row) => {
    const values = indoorPlaceRowSchema.parse(row.values);
    const buildingId = buildings.get(
      values.building_name?.trim()
        .toLowerCase() ?? '',
    )?.[0];

    if (!buildingId) {
      throw new Error('Building could not be resolved.');
    }

    return {
      school_id: schoolId,
      building_id: buildingId,
      floor: values.floor,
      name: values.name,
      type: values.type,
      description: values.description,
    };
  });
}
