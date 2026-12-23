// @vitest-environment node
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  shortActorRef, writeAuditEntry,
} from '@/lib/audit/server';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response(null, {
    status: 201,
  }));
  vi.stubGlobal('fetch', fetchMock);
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://catlas.supabase.co/';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('audit helper', () => {
  it('shortens an actor id without exposing the whole uuid', () => {
    expect(shortActorRef('ABCDEF12-3456-7890-ABCD-EF1234567890'))
      .toBe('abcd');
    expect(shortActorRef('')).toBe('anon');
  });

  it('writes an audit entry with the service role key', async () => {
    const written = await writeAuditEntry({
      category: 'admin_action',
      schoolId: 'school-1',
      actorRole: 'school',
      actorId: 'abcdef12-3456-7890-abcd-ef1234567890',
      action: 'students.list_viewed',
      summary: 'Viewed student list (role=school)',
    });

    expect(written).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, options] = fetchMock.mock.calls[0] as [
      string,
      {
        body: string;
        headers: Record<string, string>;
        method: string;
      },
    ];
    const stored = JSON.parse(options.body) as Record<string, unknown>;

    expect(url).toBe('https://catlas.supabase.co/rest/v1/audit_log');
    expect(options.method).toBe('POST');
    expect(options.headers.apikey).toBe('sb_secret_test');
    expect(options.headers.Authorization).toBe('Bearer sb_secret_test');
    expect(stored).toEqual({
      school_id: 'school-1',
      category: 'admin_action',
      severity: 'info',
      result: 'ok',
      request_id: null,
      actor_role: 'school',
      actor_ref: 'abcd',
      action: 'students.list_viewed',
      summary: 'Viewed student list (role=school)',
    });
  });

  it('returns false when the audit service rejects the entry', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, {
      status: 500,
    }));
    const written = await writeAuditEntry({
      category: 'auth',
      actorRole: 'student',
      actorId: 'user-1',
      action: 'auth.test',
      summary: 'Test event',
    });

    expect(written).toBe(false);
  });

  it('returns false without a server secret key', async () => {
    delete process.env.SUPABASE_SECRET_KEY;
    const written = await writeAuditEntry({
      category: 'auth',
      actorRole: 'student',
      actorId: 'user-1',
      action: 'auth.test',
      summary: 'Test event',
    });

    expect(written).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
