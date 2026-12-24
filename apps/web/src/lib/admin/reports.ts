import {
  z,
} from 'zod';
import {
  relationName,
  type RelationRow,
} from '@/lib/admin/places';
import type {
  AuthUser,
} from '@/lib/auth/types';

export const REPORT_TYPES = [
  'wrong_location',
  'wrong_photo',
  'wrong_details',
  'app_bug',
  'other',
] as const;

export type ReportType = typeof REPORT_TYPES[number];

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  wrong_location: 'Wrong location',
  wrong_photo: 'Wrong photo',
  wrong_details: 'Wrong office or room details',
  app_bug: 'App bug',
  other: 'Other',
};

export const reportCreateSchema = z.object({
  locationId: z.string()
    .uuid(),
  type: z.enum(REPORT_TYPES),
  note: z.string()
    .trim()
    .max(1000)
    .optional()
    .nullable(),
});

export const reportStatusSchema = z.object({
  status: z.enum([
    'open',
    'resolved',
  ]),
});

type ReportProfileRow = {
  first_name: string | null;
  surname: string | null;
  level: number | null;
};

export type ReportRow = {
  id: string;
  school_id: string;
  location_id: string;
  location_name: string;
  reporter_id: string | null;
  type: string;
  note: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  profiles?: ReportProfileRow | ReportProfileRow[] | null;
  schools?: RelationRow | RelationRow[] | null;
};

export const REPORT_SELECT =
  'id,school_id,location_id,location_name,reporter_id,type,note,' +
  'status,created_at,updated_at,profiles(first_name,surname,level),' +
  'schools(name)';

function firstRelation<T>(
  value: T | T[] | null | undefined,
): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value ?? null;
}

function normalizeType(value: string): ReportType {
  const matched = REPORT_TYPES.find((type) => {
    return type === value;
  });

  return matched ?? 'other';
}

export function mapReport(row: ReportRow) {
  const profile = firstRelation(row.profiles);
  const firstName = profile?.first_name?.trim() ?? '';
  const surname = profile?.surname?.trim() ?? '';
  const studentName = [
    firstName,
    surname,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();
  const type = normalizeType(row.type);

  return {
    id: row.id,
    locationId: row.location_id,
    locationName: row.location_name,
    type,
    typeLabel: REPORT_TYPE_LABELS[type],
    note: row.note?.trim() ?? '',
    status: row.status === 'resolved' ? 'resolved' : 'open',
    reporterName: studentName || 'Student',
    reporterLevel: profile?.level ?? null,
    schoolName: relationName(row.schools ?? null),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function cleanReportNote(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim() ?? '';

  return trimmed || null;
}

export function reportAuthError(user: AuthUser): {
  status: number;
  code: string;
  message: string;
} | null {
  if (user.role !== 'school') {
    return {
      status: 403,
      code: 'FORBIDDEN_ROLE',
      message: 'Only the School dashboard can manage location reports.',
    };
  }

  if (!user.schoolId) {
    return {
      status: 403,
      code: 'FORBIDDEN_SCOPE',
      message: 'Your account is missing a school scope.',
    };
  }

  return null;
}
