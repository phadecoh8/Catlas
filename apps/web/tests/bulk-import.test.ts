// @vitest-environment node
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  BULK_IMPORT_MAX_BYTES,
  buildImportRecords,
  buildTemplateCsv,
  readImportRows,
  validateImportRows,
} from '@/lib/admin/bulk-import';
import {
  neutralizeCsvCell,
  parseCsv,
} from '@/lib/admin/csv';

const mocks = vi.hoisted(() => {
  return {
    getSession: vi.fn(),
    writeAuditEntry: vi.fn(),
  };
});

vi.mock('@/lib/auth/session', () => {
  return {
    getSession: mocks.getSession,
  };
});

vi.mock('@/lib/audit/server', () => {
  return {
    writeAuditEntry: mocks.writeAuditEntry,
  };
});

import {
  POST as previewImport,
} from '@/app/api/admin/bulk-imports/preview/route';
import {
  POST as commitImport,
} from '@/app/api/admin/bulk-imports/commit/route';
import {
  GET as getTemplate,
} from '@/app/api/admin/bulk-imports/templates/[kind]/route';

const fetchMock = vi.fn();

const schoolId = '11111111-1111-4111-8111-111111111111';
const buildingId = '22222222-2222-4222-8222-222222222222';

function sessionFor(overrides: Record<string, unknown> = {
}) {
  return {
    user: {
      id: 'school-admin-1',
      email: 'school@example.com',
      role: 'school',
      schoolId,
      facultyId: null,
      departmentId: null,
      level: null,
      mustChangePassword: false,
      provider: 'supabase',
      ...overrides,
    },
    redirectTo: '/admin/school',
  };
}

function importRequest(body: unknown) {
  return new Request('https://mycatlas.vercel.app/api/preview', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

function callUrl(index: number): URL {
  const [url] = fetchMock.mock.calls[index] as [string];

  return new URL(url);
}

function callBody(index: number): Array<Record<string, unknown>> {
  const [, init] = fetchMock.mock.calls[index] as [string, RequestInit];

  return JSON.parse(String(init.body)) as Array<Record<string, unknown>>;
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSession.mockResolvedValue(sessionFor());
  mocks.writeAuditEntry.mockReset();
  mocks.writeAuditEntry.mockResolvedValue(true);
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
});

describe('CSV helpers', () => {
  it('parses quoted cells, CRLF, BOM and skips empty rows', () => {
    const parsed = parseCsv(
      '\uFEFFname,description\r\n' +
      '"Main, Hall","Line ""one"""\r\n' +
      ',\r\n' +
      'Library,"Reading rooms"',
    );

    expect(parsed.headers).toEqual([
      'name',
      'description',
    ]);
    expect(parsed.rows).toEqual([
      {
        rowNumber: 2,
        cells: [
          'Main, Hall',
          'Line "one"',
        ],
      },
      {
        rowNumber: 4,
        cells: [
          'Library',
          'Reading rooms',
        ],
      },
    ]);
  });

  it('neutralizes spreadsheet formula prefixes', () => {
    expect(neutralizeCsvCell('=SUM(A1)')).toBe('\'=SUM(A1)');
    expect(neutralizeCsvCell(' +cmd')).toBe('\' +cmd');
    expect(neutralizeCsvCell('-2+3')).toBe('\'-2+3');
    expect(neutralizeCsvCell('@import')).toBe('\'@import');
    expect(neutralizeCsvCell('Safe text')).toBe('Safe text');
  });
});

describe('bulk import validation', () => {
  it('builds the expected templates and rejects mismatched headers', () => {
    expect(buildTemplateCsv('buildings')).toBe(
      'name,description,lat,lng,opening_hours\r\n',
    );
    expect(readImportRows('buildings', 'wrong,header\r\nA,B')).toEqual({
      ok: false,
      code: 'INVALID_HEADERS',
      message:
        'Use the template header row: ' +
        'name,description,lat,lng,opening_hours.',
    });
    expect(readImportRows('buildings', buildTemplateCsv('buildings')))
      .toMatchObject({
        ok: false,
        code: 'NO_ROWS',
      });
    const huge = 'name,description\r\n' + 'a'.repeat(BULK_IMPORT_MAX_BYTES);
    expect(readImportRows('buildings', huge)).toMatchObject({
      ok: false,
      code: 'FILE_TOO_LARGE',
    });
  });

  it('reports row-level errors and neutralizes formula values', () => {
    const structure = readImportRows(
      'buildings',
      buildTemplateCsv('buildings') +
      'Main Hall,"=HYPERLINK(""https://example.test"")",7.8,5.5,8am\r\n' +
      'Broken Hall,Bad coordinates,7.8,,\r\n',
    );

    expect(structure.ok).toBe(true);

    if (!structure.ok) {
      return;
    }

    const preview = validateImportRows(
      'buildings',
      structure.rows,
      new Map(),
    );

    expect(preview.totalRows).toBe(2);
    expect(preview.validRows).toBe(1);
    expect(preview.hasErrors).toBe(true);
    expect(preview.rows[0]?.valid).toBe(true);
    expect(preview.rows[0]?.values.description).toBe(
      '\'=HYPERLINK("https://example.test")',
    );
    expect(preview.rows[1]?.valid).toBe(false);
    expect(preview.rows[1]?.errors.map((error) => {
      return error.field;
    })).toContain('lat');
  });

  it('resolves school buildings and rejects unknown or duplicate names', () => {
    const structure = readImportRows(
      'locations',
      buildTemplateCsv('locations') +
      'Main Hall,Library,Library,Reading,7.8,5.5,true\r\n' +
      'Missing Hall,Office,Office,Admin,,,false\r\n',
    );

    expect(structure.ok).toBe(true);

    if (!structure.ok) {
      return;
    }

    const duplicate = validateImportRows(
      'locations',
      structure.rows,
      new Map([
        [
          'main hall',
          [
            buildingId,
            'other-building',
          ],
        ],
      ]),
    );

    expect(duplicate.rows[0]?.errors[0]?.field).toBe('building_name');
    expect(duplicate.rows[0]?.errors[0]?.message).toContain('More than one');
    expect(duplicate.rows[1]?.errors[0]?.message).toContain('No building');

    const resolved = validateImportRows(
      'locations',
      structure.rows.slice(0, 1),
      new Map([
        [
          'main hall',
          [
            buildingId,
          ],
        ],
      ]),
    );
    const records = buildImportRecords(
      'locations',
      resolved.rows,
      new Map([
        [
          'main hall',
          [
            buildingId,
          ],
        ],
      ]),
      schoolId,
    );

    expect(records).toEqual([
      {
        school_id: schoolId,
        building_id: buildingId,
        name: 'Library',
        category: 'Library',
        description: 'Reading',
        lat: 7.8,
        lng: 5.5,
        visitor_accessible: true,
      },
    ]);
  });
});

describe('bulk import routes', () => {
  it('returns a downloadable template only to the School role', async () => {
    mocks.getSession.mockResolvedValue(sessionFor({
      role: 'faculty',
    }));
    const denied = await getTemplate(
      new Request('https://mycatlas.vercel.app/api/template'),
      {
        params: Promise.resolve({
          kind: 'buildings',
        }),
      },
    );

    expect(denied.status).toBe(403);

    mocks.getSession.mockResolvedValue(sessionFor());
    const response = await getTemplate(
      new Request('https://mycatlas.vercel.app/api/template'),
      {
        params: Promise.resolve({
          kind: 'locations',
        }),
      },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Disposition')).toContain(
      'catlas-locations-template.csv',
    );
    expect(await response.text()).toContain('building_name,name');
  });

  it('previews rows without saving anything', async () => {
    const response = await previewImport(importRequest({
      kind: 'buildings',
      csv:
        'name,description,lat,lng,opening_hours\r\n' +
        'Main Hall,Central,7.8,5.5,8am\r\n',
    }));
    const body = (await response.json()) as {
      valid: boolean;
      totalRows: number;
    };

    expect(response.status).toBe(200);
    expect(body.valid).toBe(true);
    expect(body.totalRows).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses to commit when any row has an error', async () => {
    const response = await commitImport(importRequest({
      kind: 'buildings',
      csv:
        'name,description,lat,lng,opening_hours\r\n' +
        'Main Hall,Central,7.8,5.5,8am\r\n' +
        ',Missing name,7.8,5.5,8am\r\n',
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
      rows: unknown[];
    };

    expect(response.status).toBe(422);
    expect(body.error.code).toBe('IMPORT_HAS_ERRORS');
    expect(body.rows).toHaveLength(2);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });

  it('commits all valid rows with the session school id', async () => {
    fetchMock.mockResolvedValueOnce(Response.json(null, {
      status: 201,
    }));
    const response = await commitImport(importRequest({
      kind: 'buildings',
      csv:
        'name,description,lat,lng,opening_hours\r\n' +
        'Main Hall,Central,7.8,5.5,8am\r\n' +
        'Library,Reading,7.9,5.6,9am\r\n',
    }));
    const body = (await response.json()) as {
      imported: number;
      kind: string;
    };

    expect(response.status).toBe(200);
    expect(body).toEqual({
      imported: 2,
      kind: 'buildings',
    });
    expect(callUrl(0).pathname).toBe('/rest/v1/buildings');
    expect(callBody(0)).toHaveLength(2);
    expect(callBody(0)[0]).toMatchObject({
      school_id: schoolId,
      name: 'Main Hall',
      lat: 7.8,
      lng: 5.5,
    });
    expect(callBody(0)[1]).toMatchObject({
      school_id: schoolId,
      name: 'Library',
    });
    expect(mocks.writeAuditEntry).toHaveBeenCalledWith({
      category: 'admin_action',
      schoolId,
      actorRole: 'school',
      actorId: 'school-admin-1',
      action: 'bulk_import.committed',
      summary: 'Imported 2 buildings rows',
    });
  });

  it('reports a failed commit without claiming partial success', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({
      message: 'insert failed',
    }, {
      status: 400,
    }));
    const response = await commitImport(importRequest({
      kind: 'buildings',
      csv:
        'name,description,lat,lng,opening_hours\r\n' +
        'Main Hall,Central,7.8,5.5,8am\r\n',
    }));
    const body = (await response.json()) as {
      error: {
        code: string;
      };
    };

    expect(response.status).toBe(502);
    expect(body.error.code).toBe('IMPORT_COMMIT_FAILED');
    expect(mocks.writeAuditEntry).not.toHaveBeenCalled();
  });
});
