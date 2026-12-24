# Catlas Data Model and Retention

Draft; confirm before building. Staff fields (such as `staff_id`) arrive with
the future Staff role.

Account credentials, verified email addresses, passwords and refresh sessions
live in Supabase Auth. `Profile` (role, school_id, faculty_id, department_id,
level, surname, first_name, phone, jamb_reg_no, matric_no, avatar_url,
consented_at, must_change_password) references `auth.users` by ID and is used by
every role. Dashboard profiles are seeded with their role and scope; the sign-up
trigger can only assign `student`. Enrollment review is deferred for now, so
there is no pending, accepted or declined state; a verified student goes
straight to the student home page. The Supabase SQL in
`apps/web/supabase/schema.sql` also defines the public school, faculty and
department choices used during sign-up, the minimal `audit_log` table used for
account creation, password changes, content/import actions and student-list
access, and the interim tables used by the School dashboard and student app
until the Express API takes them over: `buildings` (name, description,
photo_url, photo_public_id, lat, lng, opening_hours), `locations` (building_id,
name, category, description, photo_url, photo_public_id, lat, lng,
visitor_accessible), `indoor_places` (building_id, floor, name, type,
description, photo_url, photo_public_id), `academic_sessions` (school_id, name,
ends_on, next_starts_on, status), `announcements` and `events` (school_id,
scope, faculty_id, department_id, author_role, author_id, content, times),
`class_updates` and `assignments` (school_id, faculty_id, department_id, level,
course details, times, optional location IDs, status and previous details),
`bookmarks` (school_id, user_id, location_id), and `feedback` (school_id,
faculty_id, department_id, user_id, message, status, timestamps). A feedback row
cascades when its student profile is deleted. Profile rows also keep
`avatar_public_id` so replaced Cloudinary avatars can be removed. The future app
PostgreSQL database will contain the same `AcademicSession`, `GraduationBatch`
and `GraduationBatchStudent` (status, recommended_at, decided_by, decided_at,
grace_until), `ClassUpdate`, `Assignment`, `Announcement`, `Event`, `Bookmark`,
`RecentSearch`, `Notification`, `Report` (school_id, type, location_id, note,
status, reporter_id), `Feedback` (school_id, faculty_id, department_id, user_id,
message, status), `BulkImport` (school_id, kind, status, row_errors,
created_by), and `AuditLog`. Supabase also stores `WaitlistEntry` (name, school,
faculty, department, level, email, consented_at, created_at). Catlas does not
use a username field.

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
