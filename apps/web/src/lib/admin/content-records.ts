import {
  z,
} from 'zod';
import {
  relationName,
  type RelationRow,
} from '@/lib/admin/places';

export const announcementSchema = z.object({
  title: z.string()
    .trim()
    .min(1)
    .max(160),
  body: z.string()
    .trim()
    .min(1)
    .max(4000),
});

export type AnnouncementRow = {
  id: string;
  scope: string;
  title: string;
  body: string;
  author_role: string;
  faculty_id: string | null;
  department_id: string | null;
  created_at: string;
  updated_at: string;
  faculties?: RelationRow | RelationRow[] | null;
  departments?: RelationRow | RelationRow[] | null;
};

export const ANNOUNCEMENT_SELECT =
  'id,scope,title,body,author_role,faculty_id,department_id,' +
  'created_at,updated_at,faculties(name),departments(name)';

export function mapAnnouncement(row: AnnouncementRow) {
  return {
    id: row.id,
    scope: row.scope,
    title: row.title,
    body: row.body,
    authorRole: row.author_role,
    facultyId: row.faculty_id,
    facultyName: relationName(row.faculties ?? null),
    departmentId: row.department_id,
    departmentName: relationName(row.departments ?? null),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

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
})
  .refine((value) => {
    if (!value.endsAt) {
      return true;
    }

    return Date.parse(value.endsAt) > Date.parse(value.startsAt);
  }, {
    message: 'The event must end after it starts.',
    path: [
      'endsAt',
    ],
  });

export type EventRow = {
  id: string;
  scope: string;
  title: string;
  description: string | null;
  venue: string | null;
  starts_at: string;
  ends_at: string | null;
  author_role: string;
  created_at: string;
  updated_at: string;
};

export const EVENT_SELECT =
  'id,scope,title,description,venue,starts_at,ends_at,' +
  'author_role,created_at,updated_at';

export function mapEvent(row: EventRow) {
  return {
    id: row.id,
    scope: row.scope,
    title: row.title,
    description: row.description?.trim() ?? '',
    venue: row.venue?.trim() ?? '',
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    authorRole: row.author_role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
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
