import {
  z,
} from 'zod';
import {
  adminRestHeaders,
} from '@/lib/admin/places';

export const classUpdateSchema = z.object({
  courseCode: z.string()
    .trim()
    .min(1)
    .max(30),
  courseTitle: z.string()
    .trim()
    .min(1)
    .max(160),
  venue: z.string()
    .trim()
    .min(1)
    .max(160),
  locationId: z.string()
    .uuid()
    .optional()
    .nullable()
    .transform((value) => value ?? null),
  startsAt: z.string()
    .trim()
    .datetime({
      offset: true,
    }),
  endsAt: z.string()
    .trim()
    .datetime({
      offset: true,
    })
    .optional()
    .nullable(),
  status: z.enum([
    'scheduled',
    'cancelled',
    'moved',
  ])
    .default('scheduled'),
  previousStartsAt: z.string()
    .trim()
    .datetime({
      offset: true,
    })
    .optional()
    .nullable(),
  previousEndsAt: z.string()
    .trim()
    .datetime({
      offset: true,
    })
    .optional()
    .nullable(),
  previousVenue: z.string()
    .trim()
    .max(160)
    .optional()
    .nullable(),
  previousLocationId: z.string()
    .uuid()
    .optional()
    .nullable(),
  notes: z.string()
    .trim()
    .max(2000)
    .optional()
    .nullable(),
})
  .refine((value) => {
    if (!value.endsAt) {
      return true;
    }

    return Date.parse(value.endsAt) > Date.parse(value.startsAt);
  }, {
    message: 'The class must end after it starts.',
    path: [
      'endsAt',
    ],
  })
  .refine((value) => {
    if (value.status !== 'moved') {
      return true;
    }

    return Boolean(value.previousVenue || value.previousStartsAt);
  }, {
    message: 'A moved class needs its previous venue or time.',
    path: [
      'previousVenue',
    ],
  });

export type ClassUpdateInput = z.infer<typeof classUpdateSchema>;

export type ClassUpdateRow = {
  id: string;
  course_code: string;
  course_title: string;
  venue: string;
  location_id: string | null;
  starts_at: string;
  ends_at: string | null;
  status: string;
  previous_starts_at: string | null;
  previous_ends_at: string | null;
  previous_venue: string | null;
  previous_location_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export const CLASS_UPDATE_SELECT =
  'id,course_code,course_title,venue,location_id,starts_at,ends_at,' +
  'status,previous_starts_at,previous_ends_at,previous_venue,' +
  'previous_location_id,notes,created_at,updated_at';

export function cleanOptional(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';

  return trimmed || null;
}

export function mapClassUpdate(row: ClassUpdateRow) {
  return {
    id: row.id,
    courseCode: row.course_code,
    courseTitle: row.course_title,
    venue: row.venue,
    locationId: row.location_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    previousStartsAt: row.previous_starts_at,
    previousEndsAt: row.previous_ends_at,
    previousVenue: row.previous_venue,
    previousLocationId: row.previous_location_id,
    notes: row.notes?.trim() ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findSchoolLocation(
  config: {
    url: string;
    key: string;
  },
  locationId: string | null,
  schoolId: string,
): Promise<
  | {
    id: string;
    name: string;
  }
  | null
> {
  if (!locationId) {
    return null;
  }

  const params = new URLSearchParams({
    select: 'id,name',
    id: `eq.${locationId}`,
    school_id: `eq.${schoolId}`,
    limit: '1',
  });

  try {
    for (const table of [
      'buildings',
      'locations',
    ]) {
      const response = await fetch(
        `${config.url}/rest/v1/${table}?${params.toString()}`,
        {
          headers: adminRestHeaders(config),
          cache: 'no-store',
          signal: AbortSignal.timeout(10_000),
        },
      );

      if (!response.ok) {
        return null;
      }

      const rows = (await response.json()) as Array<{
        id: string;
        name?: string | null;
      }>;
      const row = rows[0];

      if (row) {
        return {
          id: row.id,
          name: row.name?.trim() ?? '',
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}

export async function ensureSchoolLocation(
  config: {
    url: string;
    key: string;
  },
  locationId: string | null,
  schoolId: string,
): Promise<boolean> {
  if (!locationId) {
    return true;
  }

  const location = await findSchoolLocation(
    config,
    locationId,
    schoolId,
  );

  return Boolean(location);
}

export function classUpdateBody(
  input: ClassUpdateInput,
  scope: {
    schoolId: string;
    facultyId: string;
    departmentId: string;
    level: number;
  },
) {
  const isMoved = input.status === 'moved';

  return {
    school_id: scope.schoolId,
    faculty_id: scope.facultyId,
    department_id: scope.departmentId,
    level: scope.level,
    course_code: input.courseCode,
    course_title: input.courseTitle,
    venue: input.venue,
    location_id: input.locationId ?? null,
    starts_at: input.startsAt,
    ends_at: input.endsAt ?? null,
    status: input.status,
    previous_starts_at: isMoved ? input.previousStartsAt ?? null : null,
    previous_ends_at: isMoved ? input.previousEndsAt ?? null : null,
    previous_venue: isMoved ? cleanOptional(input.previousVenue) : null,
    previous_location_id: isMoved ? input.previousLocationId ?? null : null,
    notes: cleanOptional(input.notes),
  };
}
