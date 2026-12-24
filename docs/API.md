# Catlas API Conventions

Draft plan for the Express API. The rules in `AGENTS.md` take priority if the
two disagree.

## General

- Base path: `/api/v1`
- JSON requests and responses (`Content-Type: application/json`)
- IDs are UUIDs
- Times are stored and sent in UTC (ISO 8601). The UI shows them in
  Africa/Lagos.
- Every request body, query and parameter is validated with Zod.
- Authenticated calls send `Authorization: Bearer <access token>`, attached by
  the Next.js server.

## Errors

One shape for every error:

```json
{
  "error": {
    "code": "FORBIDDEN_SCOPE",
    "message": "You cannot access this resource.",
    "details": []
  }
}
```

| Status | Use                                                                  |
| ------ | -------------------------------------------------------------------- |
| 400    | Validation failed (`details` lists fields)                           |
| 401    | Missing, expired or invalid token                                    |
| 403    | Authenticated but outside the allowed role or scope                  |
| 404    | Not found (also used when a resource exists in another school)       |
| 409    | Conflict (for example duplicate bookmark or already on the waitlist) |
| 423    | Session locked (the school's session has ended)                      |
| 429    | Rate limited                                                         |
| 500    | Unexpected error (no internal details in the response)               |

Login and reset endpoints return the same response whether or not an account
exists.

## Pagination

Lists use cursor pagination: `?limit=20&cursor=<opaque>`. Responses return
`items` and `nextCursor` (null at the end). Maximum `limit` is 50.

## Scoping rules

- `school_id` for scoped data comes from the account, never from the client.
- Cross-school access returns 404, not 403, so existence is not revealed.
- Dashboard endpoints apply the role scope from `docs/PRODUCT.md` (Who sees
  what).
- Writes that post classes, assignments, announcements or events check the
  session lock.

## Rate limits

Stricter limits on login, password reset, sign-up, search, guest, waitlist,
newsletter, reports and assistant endpoints. Responses include `Retry-After`
on 429. Until the Express API is set up, guest place reads are limited to 60
requests per 10 minutes per IP address.

## Endpoint plan (draft)

Each row matches a folder in `apps/api/src/modules/`.

| Module            | Examples                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| auth (stub)       | Supabase Auth handles sign-up, login, refresh, logout, email verification and password reset in Next.js; the Express module is not used for credentials. Next.js routes: `POST /api/auth/signup`, `GET /api/auth/session`, `GET /api/auth/schools`, `POST /api/auth/email-hook` (Supabase Send Email Hook; signature verified; sends signup and recovery codes and links through the same EmailJS template), `POST /api/auth/reset-password` (completed recovery session updates the password and clears `must_change_password`), `PATCH /api/auth/password` (change the signed-in user's password, clear `must_change_password` and audit log it; also used from Account settings), and `DELETE /api/auth/account` (signed-in user deletes their own account after typing `delete account` and confirming the deletion checklist; no password re-entry; removes the Supabase Auth user and cascades the profile row). Admin sign-in is at `/meh/login`; student accounts are rejected. |
| guest             | `GET /api/guest/places?school_id=`, `GET /api/guest/places/:id?school_id=` (public, rate limited; only the chosen school's visitor-accessible locations, no indoor places)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| schools           | `GET /schools` (public list for the login picker)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| faculties         | `GET /faculties`, founder: `POST`, `PATCH`, `DELETE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| departments       | `GET /departments`, founder: `POST`, `PATCH`, `DELETE` (the Dean in a future version)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| users             | `GET /me`, `PATCH /me`, `DELETE /me` (account deletion, immediate and permanent), founder: `PATCH /api/founder/feedback/:id` (correct a student's declared level from a feedback item; audit logged)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| accounts          | founder: `GET /api/founder/accounts`, `POST /api/founder/accounts` (create a dashboard account with a one-time temporary password shown once; audit logged), `GET /api/founder/counts` (school-level registered-user, student and dashboard-account totals only; no individual records)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| academic-sessions | `GET /academic-sessions/current`, School: `PUT /academic-sessions/current`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| graduation        | School: `GET /graduation/batches`, `POST /graduation/batches/:id/approve`, `POST /graduation/batches/:id/decline`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| buildings         | `GET /buildings/:id`, School: `POST`, `PATCH`, `DELETE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| locations         | `GET /locations`, `GET /locations/:id`, School: `POST`, `PATCH`, `DELETE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| indoor-places     | `GET /buildings/:id/indoor-places`, School and owner tools: `POST`, `PATCH`, `DELETE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| search            | `GET /search?q=`, `GET /search/recent`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| bookmarks         | `GET /bookmarks`, `PUT /bookmarks/:locationId`, `DELETE /bookmarks/:locationId`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| classes           | `GET /classes`, `GET /classes/next`, governor: `POST`, `PATCH` (mark cancelled or moved)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| assignments       | `GET /assignments`, governor: `POST`, `PATCH`, `DELETE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| announcements     | `GET /announcements`, committee, HOD, Dean, School: `POST`, `PATCH`, `DELETE`; founder: platform notices                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| events            | `GET /events`, same posters as announcements                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| notifications     | Student: `GET /api/student/notifications`, `POST /api/student/notifications/read` (mark one, several or all in-app notifications as read; backed by `notification_reads`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| reports           | Student: `POST /api/student/reports`; School: `GET /api/admin/reports`, `PATCH /api/admin/reports/:id` (status only, audit logged); founder: `GET /api/founder/reports` (all schools)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| feedback          | Student: `POST /api/student/feedback` (saves to the student's school, faculty and department), HOD, Dean and School: `GET /api/admin/feedback`; founder: `GET /api/founder/feedback`, `PATCH /api/founder/feedback/:id` (correct a student's level from a feedback item; audit logged)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| imports           | School: `GET /imports/templates/:kind`, `POST /imports/:kind/preview`, `POST /imports/:id/commit`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| uploads           | `POST /uploads/sign` (signed Cloudinary upload)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| waitlist          | `POST /api/waitlist` (Next.js route; requires consent, honeypot and minimum fill time; saves to Supabase; replies "already registered" for repeats). Founder reads entries at `/api/founder/waitlist` after Supabase Auth verifies the founder's role.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| newsletter        | `POST /newsletter/subscribe` (sends a confirmation email), `GET /newsletter/confirm?token=`, `POST /newsletter/unsubscribe` (also reached from the link in every email); public, rate limited; stored in the waitlist database                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| assistant         | `POST /assistant/chat` (rate limited; answers from the Catlas knowledge base; no personal data sent to the AI)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| admin             | dashboards and student lists by scope; `GET /api/admin/students` (Next.js route; cursor paginated; class governors see own department and level, HOD/committee see own department by level, Deans see own faculty, School sees own school; founder gets `FOUNDER_COUNTS_ONLY`; every list view is audit logged)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| audit             | audit log writes and reads (who may read it is an open question)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| jobs              | `POST /jobs/:name` (scheduler only, requires `CRON_SECRET`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Buildings, locations and indoor places are stored in Supabase tables for now.
Next.js route handlers own School building, location and indoor place CRUD and
photo signing until the Express API is set up:

- `GET /api/admin/buildings`, `POST /api/admin/buildings`,
  `PATCH /api/admin/buildings/:id`, `DELETE /api/admin/buildings/:id` (School
  only; every query and write is scoped to the School account's own school;
  cross-school rows return 404; create, update and delete are audit logged).
- `GET /api/admin/locations`, `POST /api/admin/locations`,
  `PATCH /api/admin/locations/:id`, `DELETE /api/admin/locations/:id` (same
  School rules; a location must reference a building in the same school).
- `GET /api/admin/indoor-places`, `POST /api/admin/indoor-places`,
  `PATCH /api/admin/indoor-places/:id`, `DELETE /api/admin/indoor-places/:id`
  (same School rules; an indoor place must reference a building in the same
  school and requires a floor and name; type, description and photo are
  optional).
- `GET /api/admin/locations/options` returns the signed-in school's buildings
  (`kind: "building"`) and locations (`kind: "location"`) for admin role
  pickers. Class updates and assignment submission places accept either a
  building ID or a location ID from the same school.
- `POST /api/admin/uploads/sign` returns a short-lived signed Cloudinary image
  upload for `buildings`, `locations`, `indoor-places` inside the School
  account's school folder, or for `avatars` inside the signed-in user's folder.
  School-scoped kinds require the School role; avatars require any signed-in
  Supabase session. Returns 503 `UPLOADS_NOT_CONFIGURED` until Cloudinary server
  keys are set.

Deleting a building also deletes its locations and indoor places through
database cascades. Old Cloudinary images are removed on a best-effort basis when
a photo is replaced or removed, and when a building is deleted.

## School content and session routes

Next.js route handlers own content posting and student reads until the Express
API is set up. Every query filters by the session's `school_id` and role scope;
scope values are never accepted from the client. Writes that post announcements,
events, class updates or assignments return 423 `SESSION_LOCKED` when the
school's current academic session has ended (Africa/Lagos date).

- `GET /api/admin/session` and `GET /api/admin/academic-sessions/current` read
  the school's current academic session. `PUT` sets its end date and next start
  date (School only, audit logged).
- `GET /api/admin/announcements`, `POST /api/admin/announcements`,
  `PATCH /api/admin/announcements/:id`, `DELETE /api/admin/announcements/:id`
  and `GET /api/admin/events`, `POST /api/admin/events`,
  `PATCH /api/admin/events/:id`, `DELETE /api/admin/events/:id` are available to
  Deans, HODs, committees and School, each listing and writing only for their
  own scope. Announcement and event edits and deletes are audit logged.
- `GET /api/admin/class-updates`, `POST /api/admin/class-updates`,
  `PATCH /api/admin/class-updates/:id`, `DELETE /api/admin/class-updates/:id`
  and `GET /api/admin/assignments`, `POST /api/admin/assignments`,
  `PATCH /api/admin/assignments/:id`, `DELETE /api/admin/assignments/:id` are
  available to class governors only, always scoped to their own school, faculty,
  department and level. Location IDs are validated against the same school and
  may be a building or a location. Previous class details are stored only when
  status is `moved`. Assignment writes accept `submissionMode` (`in_school` by
  default, or `online`), `submissionLocationId` and `submissionDetails`:
  `in_school` requires a campus place and clears details, while `online`
  requires details and clears the location. Edits and deletes are blocked by the
  session lock and audit logged.

## Feedback routes

- `POST /api/student/feedback` accepts `{ message }` from a signed-in student
  and stores `school_id`, `faculty_id`, `department_id` and `user_id` from the
  session, never from the client. Students without a department scope are
  rejected.
- `GET /api/admin/feedback` is available to HODs, committees, Deans and School,
  filtered to their own school and role scope (School: whole school; Dean:
  faculty; HOD and committee: department). Each item shows the student's name
  and declared level plus the message and timestamps.
- `GET /api/founder/feedback` lists feedback across all schools for the founder,
  showing the student's name and declared level from the feedback item. No
  phone, email or matric number is selected or returned.
- `PATCH /api/founder/feedback/:id` accepts `{ level }` (100 to 800 in steps of
  100), updates that feedback item's student profile inside the feedback's
  school and writes an audit entry with IDs only. Missing or cross-scope
  feedback returns 404 `FEEDBACK_NOT_FOUND`.

The `feedback` table must be created in Supabase before these routes work; the
idempotent migration is `apps/web/supabase/feedback-migration.sql`.

## Auth email and password reset routes

- `POST /api/auth/email-hook` verifies the Supabase Send Email Hook signature
  and handles `signup` and `recovery` actions through the single branded EmailJS
  template (`to_email`, `code`, `verify_link`). Signup links open
  `/verify-email?email=...&code=...`; recovery links open
  `/reset-password?email=...&code=...`. Unsupported actions are rejected.
- `POST /api/auth/reset-password` requires the recovery session established by
  `verifyOtp({ type: "recovery" })`, validates `newPassword` with Zod (12 to 128
  characters), updates the Supabase Auth user with the server secret key, then
  clears `must_change_password` on the profile and audits `auth.password_reset`.
  Missing sessions return 401; incomplete resets return 502 with
  `PASSWORD_RESET_FAILED` or `PASSWORD_RESET_INCOMPLETE`.
- `GET /api/auth/schools` supplies the login school selector. Guests are sent to
  `/guest?school=<school_id>`; sign-in itself still uses Supabase email and
  password and the profile determines the school.
- Configure the Supabase Auth redirect allowlist with both local and deployed
  `/reset-password` URLs. Reset requests always return the same generic response
  for unknown addresses, except explicit rate-limit and network errors.

## Student content, bookmarks and account

Student reads load persisted content from Supabase; static demo content is no
longer used. Announcements and events are filtered to the student's school and
matching faculty and department audience (School items reach every student).
Class updates and assignments require the student's department and level.

- `GET /api/student/places` requires a signed-in student session; the school
  always comes from the session, never the client. It returns that school's
  buildings and locations as places.
- `GET /api/student/places/:id` returns a building with its locations and indoor
  places, or a location with its sibling locations and indoor places in the same
  building. Invalid or cross-school IDs return 404 `PLACE_NOT_FOUND`.
- `GET /api/student/bookmarks` lists the signed-in student's saved places.
  `GET`, `PUT` and `DELETE /api/student/bookmarks/:locationId` check saved
  state, save a place and remove a save. The place must exist in the student's
  school. Bookmarks are stored in Supabase (`bookmarks`), not only on the
  device.
- `GET /api/guest/places?school_id=` is public and requires a valid school UUID.
  It returns only that school's visitor-accessible locations, with no indoor
  places.
- `GET /api/guest/places/:id?school_id=` returns one visitor-accessible
  location; buildings and other locations return 404.
- `PATCH /api/auth/account` updates the signed-in user's first name, surname or
  Cloudinary avatar. An avatar public ID must sit in the user's own
  `catlas/avatars/<userId>/` folder; the old avatar is removed on replacement.
- `DELETE /api/auth/account` deletes the signed-in user's own account. The body
  must be `{ confirmation: "delete account", confirmed: true }`; no password is
  required. The Supabase Auth user is removed and the profile row cascades.
- `POST /api/auth/reset-password` completes a password reset after Supabase has
  verified a recovery session. It requires a signed-in session and
  `{ newPassword }` (12 to 128 characters), updates the Supabase Auth password,
  clears `must_change_password`, writes an audit entry for `auth.password_reset`
  and returns `{ message, redirectTo }`. The reset page reaches it after
  verifying the recovery code with Supabase `verifyOtp`.
- `PATCH /api/auth/password` changes the signed-in user's password with
  `{ currentPassword, newPassword }` (new password at least 12 characters),
  clears `must_change_password` and writes an audit entry. The same endpoint
  powers the forced first-login change and Account settings change password.
- `POST /api/student/feedback` sends feedback to the HOD, Dean, School and
  founder dashboards; see Feedback routes above.
- `GET /api/student/notifications` returns `{ notifications, unreadCount }` for
  the signed-in student. The feed combines scoped announcements, events, class
  updates and assignments (new and updated items) with upcoming reminders:
  events and assignments due within 7 days and non-cancelled classes starting
  within 24 hours. Items are ordered newest first by their source content
  created or updated time. Each item has a stable key; read state is stored per
  user in `notification_reads` and degrades to unread when that table is
  missing. Keys the student cleared in `notification_dismissals` are filtered
  out.
- `POST /api/student/notifications/read` accepts `{ key }`, `{ keys }` or
  `{ all: true }` and upserts read state for the signed-in student and school.
- `POST /api/student/notifications/clear` durably dismisses the notification
  keys currently in the student's feed in `notification_dismissals` and returns
  `{ cleared }`. It does not mark items read; new or edited content keeps a new
  or changed key and appears later.
- `POST /api/student/reports` accepts `{ locationId, type, note? }` where `type`
  is `wrong_location`, `wrong_photo`, `wrong_details`, `app_bug` or `other`.
  `locationId` must be a building or location in the student's school; the route
  snapshots `location_name` and returns the created report.
- `GET /api/admin/reports` lists the signed-in School dashboard's own school
  reports newest first. `PATCH /api/admin/reports/:id` accepts
  `{ status: "open" | "resolved" }`, scoped to the School account's school, and
  writes an audit entry. Other roles get 403.
- `GET /api/founder/reports` lists reports across all schools for the founder.

Notifications, reports and assignment submission modes require the Supabase
migration `apps/web/supabase/student-features-migration.sql` to be applied.
Clearing notifications also requires
`apps/web/supabase/notification-dismissals-migration.sql`.

All student and guest place routes return 503 `PLACES_NOT_CONFIGURED` when the
Supabase server config is missing, 503 `PLACES_UNAVAILABLE` when Supabase cannot
be reached, 502 `PLACES_QUERY_FAILED` when a query fails, and 400
`INVALID_INPUT` for a missing or invalid guest `school_id`. Student routes also
reject non-student roles (`FORBIDDEN_ROLE`) and accounts still required to
change their password (`PASSWORD_CHANGE_REQUIRED`).

Search, Near me and the standalone `/map` campus overview use the student places
endpoint (Search and Near me from the browser with device location, `/map` on
the server); Home and the location detail page load places on the server. The
guest page reads visitor places from `/api/guest/places?school_id=` and keeps
its recent searches in `catlas:guest-recent-searches` on the device only.
Student recent searches also stay on the device. Home shows real events,
announcements and saved places from Supabase, and the location line uses the
signed-in user's school name after device location permission is granted.

Navigation routes go through `POST /api/route` (signed-in students only,
rate-limited). It accepts `{ origin, destination }` coordinates, calls
OpenRouteService walking directions with the server-side
`OPENROUTE_SERVICE_API_KEY`, and returns `{ coordinates }` as `[lat, lng]`
pairs. Responses set `Cache-Control: no-store`; routes are never cached. Missing
config returns 503 `ROUTING_NOT_CONFIGURED`, validation errors return 400, and
upstream failures return 502. The navigate page falls back to straight-line
distance and compass direction when routing fails. Low data mode waits for a tap
before loading the map, tiles or requesting a route; the preference and saved
offline place data stay on the device only.

## Bulk import flow

Next.js route handlers:

- `GET /api/admin/bulk-imports/templates/:kind` downloads the CSV template.
- `POST /api/admin/bulk-imports/preview` validates rows and returns row-level
  errors without saving.
- `POST /api/admin/bulk-imports/commit` saves only when every row is valid.

1. School downloads the CSV template for locations, buildings or indoor places.
2. School uploads the file to `preview`. The API validates every row and returns
   row-level errors. Nothing is saved.
3. If the file is clean, School calls `commit`. The import is all-or-nothing and
   written to the audit log.
4. Cells starting with `=`, `+`, `-` or `@` are neutralised, file size is
   limited to 1 MB, and `school_id` always comes from the account.

## Jobs

Job endpoints are called by the scheduler only. They require `CRON_SECRET`, are
idempotent, and log IDs and counts, never personal data. Jobs: `level-rollover`,
`session-lock`, `graduation-recommendation`, `reminders`, `retention-cleanup`.

## Logging

Log request IDs, user IDs, route and status. Never log names, phone numbers,
matric numbers, staff IDs, emails, passwords or tokens.
