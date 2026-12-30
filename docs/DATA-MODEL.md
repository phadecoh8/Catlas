# Catlas Data Model and Retention

Draft; confirm before building.

Account credentials, verified email addresses, passwords and refresh sessions
live in Supabase Auth. `Profile` (role, school_id, faculty_id, department_id,
level, surname, first_name, phone, jamb_reg_no, matric_no, avatar_url,
avatar_public_id, consented_at, must_change_password, enrollment_status,
reviewed_by, reviewed_at) references `auth.users` by ID and is used by every
role. Dashboard profiles are created by their parent dashboard (Founder creates
School, School creates Faculty, Faculty creates HOD, HOD creates class governor)
with their role and scope, and the sign-up trigger can only assign `student`.
The sign-up trigger sets `enrollment_status` to `accepted` when the student's
email, JAMB registration number, matric number or department, level, surname and
first name match a `student_list_entries` row for the school, otherwise
`pending`. Pending and declined students are held at `/enrollment-status` until
the School reviews them. Uploading a student list also auto-accepts matching
pending profiles. The Supabase SQL in `apps/web/supabase/schema.sql` also
defines the public school, faculty and department choices used during sign-up,
the minimal `audit_log` table used for account creation, password changes,
content/import actions and student-list access, and the interim tables used by
the School dashboard and student app until the Express API takes them over:
`student_list_entries` (school_id, faculty_id, department_id, level, surname,
first_name, optional email, jamb_reg_no and matric_no, uploaded_by, created_at;
unique per school on email, JAMB number or matric number),
`newsletter_subscribers` (email, status pending/confirmed/unsubscribed,
confirm_token, unsubscribe_token, consented_at, confirmed_at, unsubscribed_at,
timestamps; unique per email), `buildings` (name, description, photo_url,
photo_public_id, lat, lng, opening_hours), `locations` (building_id, name,
category, description, photo_url, photo_public_id, lat, lng,
visitor_accessible), `indoor_places` (building_id, floor, name, type,
description, photo_url, photo_public_id), `academic_sessions` (school_id, name,
semester_one_starts_on, semester_one_ends_on, semester_two_starts_on,
semester_two_ends_on, ends_on, next_starts_on, status), `announcements` and
`events` (school_id, scope, faculty_id, department_id, author_role, author_id,
content, times; announcements also store an optional `ends_on` date; events
also store optional banner URL and public ID plus `location_type` (`none`,
`campus` or `outside`), validated campus location ID and name snapshot,
outside-campus location and optional venue details), `class_updates` and
`assignments` (school_id, faculty_id, department_id, level, course details,
times, optional building-or-location IDs, status and previous details;
assignments also store `submission_mode` (`online` or `in_school`),
`submission_location_id` and `submission_details`), `notification_reads`
(school_id, user_id, notification_key, read_at; unique per user and key),
`notification_dismissals` (school_id, user_id, notification_key, dismissed_at;
unique per user and key), `reports` (school_id, location_id, location_name
snapshot, reporter_id, type, note, status, timestamps), `bookmarks` (school_id,
user_id, location_id), and `feedback` (school_id, faculty_id, department_id,
user_id, message, status, timestamps). A feedback row cascades when its student
profile is deleted; report rows keep their snapshotted `location_name` and set
`reporter_id` to null when the student profile is deleted. Location IDs on class
updates, assignments and event campus locations may point to either a building
or a location in the same school, so those columns do not keep a single-table
foreign key and the server validates school ownership. Profile rows also keep
`avatar_public_id` so replaced Cloudinary avatars can be removed. These tables
and columns include `weekly_class_schedules` (school_id, faculty_id,
department_id, level, recurring schedule JSON array, uploaded_by, timestamps;
one replaceable row per school, department and level) and are applied by the
existing SQL migrations
plus `apps/web/supabase/role-hierarchy-enrollment-migration.sql` and
`apps/web/supabase/newsletter-migration.sql` (mirrored in
`apps/web/supabase/schema.sql`). The future app PostgreSQL database will contain
the same `AcademicSession`, `GraduationBatch` and `GraduationBatchStudent`
(status, recommended_at, decided_by, decided_at, grace_until), `ClassUpdate`,
`Assignment`, `WeeklyClassSchedule`, `Announcement`, `Event`, `Bookmark`,
`RecentSearch`,
`Notification`, `Report` (school_id, type, location_id, note, status,
reporter_id), `Feedback` (school_id, faculty_id, department_id, user_id,
message, status), `BulkImport` (school_id, kind, status, row_errors,
created_by), `StudentListEntry`, `NewsletterSubscriber` and `AuditLog`. Supabase
also stores `WaitlistEntry` (name, school, faculty, department, level, email,
consented_at, created_at). Catlas does not use a username field.

Images are stored on Cloudinary; keep the `public_id` and URL in the database.

**Data retention (30 days by default).** A scheduled `retention-cleanup` job
removes:

- recent searches older than 30 days
- read notifications older than 30 days
- closed reports older than 30 days
- accounts whose email was never verified, after 30 days
- newsletter signups never confirmed, after 7 days
- accounts deactivated by an admin, 30 days after deactivation (graduation
  purges keep the 7-day recovery window in `docs/PRODUCT.md`, Academic session;
  self-deleted accounts are removed at once)

Waitlist entries are kept until launch plus 6 months, or until the person asks
to be removed. Newsletter subscribers are kept until they unsubscribe.

Audit logs are an exception: keep them for 12 months (decided), because they are
needed to investigate security problems. When a user deletes their account,
their audit-log entries keep only an anonymised ID, with no name, email, phone
number or matric number.
