import {
  apiError,
} from '@/lib/api/errors';
import {
  getSession,
} from '@/lib/auth/session';
import type {
  AuthSession,
  ActiveSession,
} from '@/lib/auth/types';
import {
  getSupabaseAdminConfig,
  type SupabaseConfig,
} from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

type SchoolRow = {
  id: string;
  name: string;
  is_active: boolean;
};

type SchoolCount = {
  id: string;
  name: string;
  isActive: boolean;
  registeredUsers: number;
  students: number;
  dashboardAccounts: number;
};

function isFounder(session: AuthSession): session is ActiveSession {
  return (
    session?.user.role === 'founder'
    && session.user.provider === 'supabase'
    && Boolean(session.user.id)
  );
}

async function countProfiles(
  config: SupabaseConfig,
  filters: Record<string, string>,
): Promise<number | null> {
  const params = new URLSearchParams({
    select: 'id',
    limit: '1',
    ...filters,
  });

  try {
    const response = await fetch(
      `${config.url}/rest/v1/profiles?${params.toString()}`,
      {
        method: 'HEAD',
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          Prefer: 'count=exact',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!response.ok) {
      return null;
    }

    const contentRange = response.headers.get('content-range');

    if (!contentRange) {
      return null;
    }

    const total = contentRange.split('/')[1];

    if (total === undefined || total === '*') {
      return null;
    }

    const count = Number.parseInt(total, 10);

    return Number.isFinite(count) ? count : null;
  } catch {
    return null;
  }
}

async function loadSchoolCount(
  config: SupabaseConfig,
  school: SchoolRow,
): Promise<SchoolCount | null> {
  const [registeredUsers, students] = await Promise.all([
    countProfiles(config, {
      school_id: `eq.${school.id}`,
    }),
    countProfiles(config, {
      school_id: `eq.${school.id}`,
      role: 'eq.student',
    }),
  ]);

  if (registeredUsers === null || students === null) {
    return null;
  }

  return {
    id: school.id,
    name: school.name,
    isActive: school.is_active,
    registeredUsers,
    students,
    dashboardAccounts: registeredUsers - students,
  };
}

export async function GET() {
  const config = getSupabaseAdminConfig();

  if (!config) {
    return apiError(
      503,
      'COUNTS_NOT_CONFIGURED',
      'School counts are not configured yet.',
    );
  }

  const session = await getSession();

  if (!isFounder(session)) {
    return apiError(
      403,
      'FORBIDDEN',
      'Founder sign-in is required.',
    );
  }

  if (session.user.mustChangePassword) {
    return apiError(
      403,
      'PASSWORD_CHANGE_REQUIRED',
      'Change your temporary password before viewing school counts.',
    );
  }

  const params = new URLSearchParams({
    select: 'id,name,is_active',
    order: 'name.asc',
  });

  let response: Response;

  try {
    response = await fetch(
      `${config.url}/rest/v1/schools?${params.toString()}`,
      {
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return apiError(
      503,
      'COUNTS_UNAVAILABLE',
      'School counts are unavailable right now.',
    );
  }

  if (!response.ok) {
    return apiError(
      502,
      'COUNTS_QUERY_FAILED',
      'We could not load school counts.',
    );
  }

  const schools = (await response.json()) as SchoolRow[];
  const rows = await Promise.all(
    schools.map((school) => {
      return loadSchoolCount(config, school);
    }),
  );

  if (rows.some((row) => row === null)) {
    return apiError(
      502,
      'COUNTS_QUERY_FAILED',
      'We could not load school counts.',
    );
  }

  const schoolCounts = rows as SchoolCount[];
  const totals = schoolCounts.reduce(
    (current, school) => {
      return {
        registeredUsers:
          current.registeredUsers + school.registeredUsers,
        students: current.students + school.students,
        dashboardAccounts:
          current.dashboardAccounts + school.dashboardAccounts,
      };
    },
    {
      registeredUsers: 0,
      students: 0,
      dashboardAccounts: 0,
    },
  );

  return Response.json(
    {
      totals: {
        schools: schoolCounts.length,
        ...totals,
      },
      schools: schoolCounts,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
