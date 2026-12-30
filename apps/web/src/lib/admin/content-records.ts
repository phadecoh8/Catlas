import {
  z,
} from 'zod';
import {
  findSchoolLocation,
} from '@/lib/admin/classes';
import {
  relationName,
  type RelationRow,
} from '@/lib/admin/places';

export const announcementSchema = z.object({
  title: z.string()
    .trim()
    .min(1)
    .max(160),
  endsOn: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const parsed = new Date(`${value}T00:00:00Z`);

      return Number.isFinite(parsed.getTime())
        && parsed.toISOString().slice(0, 10) === value;
    }, 'Enter a valid announcement end date.'),
  body: z.string()
    .trim()
    .min(1)
    .max(4000),
  bannerUrl: z.string()
    .trim()
    .url()
    .max(500)
    .refine((value) => value.startsWith('https://'))
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  bannerPublicId: z.string()
    .trim()
    .min(1)
    .max(255)
    .nullable()
    .optional()
    .transform((value) => value ?? null),
})
  .superRefine((value, context) => {
    if ((value.bannerUrl === null) !== (value.bannerPublicId === null)) {
      context.addIssue({
        code: 'custom',
        message: 'The announcement image upload reference is incomplete.',
        path: [
          'bannerUrl',
        ],
      });
    }
  });

export type AnnouncementRow = {
  id: string;
  scope: string;
  title: string;
  body: string;
  banner_url: string | null;
  banner_public_id: string | null;
  ends_on: string | null;
  author_role: string;
  faculty_id: string | null;
  department_id: string | null;
  created_at: string;
  updated_at: string;
  faculties?: RelationRow | RelationRow[] | null;
  departments?: RelationRow | RelationRow[] | null;
};

export const ANNOUNCEMENT_SELECT =
  'id,scope,title,body,banner_url,banner_public_id,ends_on,' +
  'author_role,faculty_id,department_id,' +
  'created_at,updated_at,faculties(name),departments(name)';

export function mapAnnouncement(row: AnnouncementRow) {
  return {
    id: row.id,
    scope: row.scope,
    title: row.title,
    body: row.body,
    bannerUrl: row.banner_url ?? null,
    bannerPublicId: row.banner_public_id ?? null,
    endsOn: row.ends_on ?? '',
    authorRole: row.author_role,
    facultyId: row.faculty_id,
    facultyName: relationName(row.faculties ?? null),
    departmentId: row.department_id,
    departmentName: relationName(row.departments ?? null),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const eventBannerUrlSchema = z.string()
  .trim()
  .url()
  .max(500)
  .refine((value) => {
    return value.startsWith('https://');
  })
  .nullable()
  .optional()
  .transform((value) => {
    return value ?? null;
  });

const eventBannerPublicIdSchema = z.string()
  .trim()
  .min(1)
  .max(255)
  .nullable()
  .optional()
  .transform((value) => {
    return value ?? null;
  });

export const eventSchema = z.object({
  title: z.string()
    .trim()
    .min(1)
    .max(160),
  description: z.string()
    .trim()
    .max(2000)
    .optional()
    .nullable(),
  venue: z.string()
    .trim()
    .max(160)
    .optional()
    .nullable(),
  bannerUrl: eventBannerUrlSchema,
  bannerPublicId: eventBannerPublicIdSchema,
  locationType: z.enum([
    'none',
    'campus',
    'outside',
  ])
    .default('none'),
  campusLocationId: z.string()
    .uuid()
    .nullable()
    .optional()
    .transform((value) => {
      return value ?? null;
    }),
  outsideLocation: z.string()
    .trim()
    .max(240)
    .nullable()
    .optional()
    .transform((value) => {
      return value ?? null;
    }),
  startsAt: z.string()
    .trim()
    .datetime({
      offset: true,
    }),
  endsAt: z.string()
    .trim()
    .datetime({
      offset: true,
    }),
})
  .superRefine((value, context) => {
    if (Date.parse(value.endsAt) <= Date.parse(value.startsAt)) {
      context.addIssue({
        code: 'custom',
        message: 'The event must end after it starts.',
        path: [
          'endsAt',
        ],
      });
    }

    if ((value.bannerUrl === null) !== (value.bannerPublicId === null)) {
      context.addIssue({
        code: 'custom',
        message: 'The event banner upload reference is incomplete.',
        path: [
          'bannerUrl',
        ],
      });
    }

    if (
      value.locationType === 'campus'
      && !value.campusLocationId
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Choose a campus building or location for this event.',
        path: [
          'campusLocationId',
        ],
      });
    }

    if (
      value.locationType === 'outside'
      && !value.outsideLocation
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Add the outside-campus location for this event.',
        path: [
          'outsideLocation',
        ],
      });
    }
  });

export type EventRow = {
  id: string;
  scope: string;
  title: string;
  description: string | null;
  venue: string | null;
  banner_url: string | null;
  banner_public_id: string | null;
  location_type: string | null;
  campus_location_id: string | null;
  campus_location_name: string | null;
  outside_location: string | null;
  starts_at: string;
  ends_at: string | null;
  author_role: string;
  created_at: string;
  updated_at: string;
};

export const EVENT_SELECT =
  'id,scope,title,description,venue,banner_url,banner_public_id,' +
  'location_type,campus_location_id,campus_location_name,' +
  'outside_location,starts_at,ends_at,author_role,' +
  'created_at,updated_at';

export function mapEvent(row: EventRow) {
  const locationType = row.location_type === 'campus'
    || row.location_type === 'outside'
    ? row.location_type
    : 'none';

  return {
    id: row.id,
    scope: row.scope,
    title: row.title,
    description: row.description?.trim() ?? '',
    venue: row.venue?.trim() ?? '',
    bannerUrl: row.banner_url ?? null,
    bannerPublicId: row.banner_public_id ?? null,
    locationType,
    campusLocationId: row.campus_location_id ?? null,
    campusLocationName: row.campus_location_name?.trim() ?? '',
    outsideLocation: row.outside_location?.trim() ?? '',
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    authorRole: row.author_role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type EventLocationFields = {
  location_type: 'none' | 'campus' | 'outside';
  campus_location_id: string | null;
  campus_location_name: string | null;
  outside_location: string | null;
};

export async function resolveEventLocation(
  config: {
    url: string;
    key: string;
  },
  schoolId: string,
  input: Pick<
    z.infer<typeof eventSchema>,
    'locationType' | 'campusLocationId' | 'outsideLocation'
  >,
): Promise<
  | {
    ok: true;
    fields: EventLocationFields;
  }
  | {
    ok: false;
  }
> {
  if (input.locationType === 'campus') {
    const location = await findSchoolLocation(
      config,
      input.campusLocationId,
      schoolId,
    );

    if (!location) {
      return {
        ok: false,
      };
    }

    return {
      ok: true,
      fields: {
        location_type: 'campus',
        campus_location_id: location.id,
        campus_location_name: location.name || 'Campus place',
        outside_location: null,
      },
    };
  }

  if (input.locationType === 'outside') {
    return {
      ok: true,
      fields: {
        location_type: 'outside',
        campus_location_id: null,
        campus_location_name: null,
        outside_location: cleanOptional(input.outsideLocation),
      },
    };
  }

  return {
    ok: true,
    fields: {
      location_type: 'none',
      campus_location_id: null,
      campus_location_name: null,
      outside_location: null,
    },
  };
}

export function cleanOptional(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';

  return trimmed || null;
}

export const assignmentSchema = z.object({
  courseCode: z.string()
    .trim()
    .min(1)
    .max(30),
  title: z.string()
    .trim()
    .min(1)
    .max(160),
  deadlineAt: z.string()
    .trim()
    .datetime({
      offset: true,
    }),
  submissionMode: z.enum([
    'online',
    'in_school',
  ])
    .default('in_school'),
  submissionLocationId: z.string()
    .uuid()
    .optional()
    .nullable()
    .transform((value) => value ?? null),
  submissionDetails: z.string()
    .trim()
    .max(2000)
    .optional()
    .nullable(),
  notes: z.string()
    .trim()
    .max(2000)
    .optional()
    .nullable(),
})
  .superRefine((value, context) => {
    if (value.submissionMode === 'online') {
      if (!value.submissionDetails?.trim()) {
        context.addIssue({
          code: 'custom',
          message: 'Add submission details for online submission.',
          path: [
            'submissionDetails',
          ],
        });
      }

      return;
    }

    if (!value.submissionLocationId) {
      context.addIssue({
        code: 'custom',
        message: 'Choose a campus place for in-school submission.',
        path: [
          'submissionLocationId',
        ],
      });
    }
  });

export type AssignmentRow = {
  id: string;
  course_code: string;
  title: string;
  deadline_at: string;
  submission_mode: string | null;
  submission_location_id: string | null;
  submission_details: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export const ASSIGNMENT_SELECT =
  'id,course_code,title,deadline_at,submission_mode,' +
  'submission_location_id,submission_details,notes,' +
  'created_at,updated_at';

export function mapAssignment(row: AssignmentRow) {
  return {
    id: row.id,
    courseCode: row.course_code,
    title: row.title,
    deadlineAt: row.deadline_at,
    submissionMode: row.submission_mode === 'online'
      ? 'online'
      : 'in_school',
    submissionLocationId: row.submission_location_id,
    submissionDetails: row.submission_details?.trim() ?? '',
    notes: row.notes?.trim() ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
