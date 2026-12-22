import {
  getSupabaseAdminConfig,
} from '@/lib/supabase/config';

export type AuditCategory =
  | 'auth'
  | 'ai'
  | 'enrollment'
  | 'admin_action'
  | 'system'
  | 'console';

export type AuditSeverity = 'info' | 'warn' | 'critical';
export type AuditResult = 'ok' | 'failed';

export type AuditEntryInput = {
  category: AuditCategory;
  severity?: AuditSeverity;
  result?: AuditResult;
  requestId?: string | null;
  schoolId?: string | null;
  actorRole: string;
  actorId: string;
  action: string;
  summary: string;
};

export function shortActorRef(actorId: string): string {
  const short = actorId.replace(/-/g, '')
    .slice(0, 4)
    .toLowerCase();

  return short || 'anon';
}

export async function writeAuditEntry(
  input: AuditEntryInput,
): Promise<boolean> {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return false;
  }

  try {
    const response = await fetch(
      `${config.url}/rest/v1/audit_log`,
      {
        method: 'POST',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          school_id: input.schoolId ?? null,
          category: input.category,
          severity: input.severity ?? 'info',
          result: input.result ?? 'ok',
          request_id: input.requestId ?? null,
          actor_role: input.actorRole,
          actor_ref: shortActorRef(input.actorId),
          action: input.action,
          summary: input.summary.slice(0, 180),
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      },
    );

    return response.ok;
  } catch {
    return false;
  }
}
