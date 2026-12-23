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

| Module            | Examples                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| auth (stub)       | Supabase Auth handles sign-up, login, refresh, logout, email verification and password reset in Next.js; the Express module is not used for credentials. Next.js routes: `POST /api/auth/signup`, `GET /api/auth/session`, `GET /api/auth/schools`, `POST /api/auth/email-hook` (Supabase Send Email Hook; signature verified; sends verification codes and links through EmailJS), `PATCH /api/auth/password` (change the signed-in user's password and clear `must_change_password`; audit logged), and `DELETE /api/auth/account` (signed-in user deletes their own account after re-entering their password; removes the Supabase Auth user and cascades the profile row). Admin sign-in is at `/meh/login`; student accounts are rejected. |
| guest             | `GET /guest/locations`, `GET /guest/search?q=` (public, rate limited; only the chosen school's visitor-accessible locations)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| schools           | `GET /schools` (public list for the login picker)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| faculties         | `GET /faculties`, founder: `POST`, `PATCH`, `DELETE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| departments       | `GET /departments`, founder: `POST`, `PATCH`, `DELETE` (the Dean in a future version)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| users             | `GET /me`, `PATCH /me`, `DELETE /me` (account deletion, immediate and permanent), founder: `PATCH /users/:id/level` (correct a student's declared level from a feedback item; audit logged)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| accounts          | founder: `GET /api/founder/accounts`, `POST /api/founder/accounts` (create a dashboard account with a one-time temporary password shown once; audit logged), `GET /api/founder/counts` (school-level registered-user, student and dashboard-account totals only; no individual records)                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| academic-sessions | `GET /academic-sessions/current`, School: `PUT /academic-sessions/current`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| graduation        | School: `GET /graduation/batches`, `POST /graduation/batches/:id/approve`, `POST /graduation/batches/:id/decline`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| buildings         | `GET /buildings/:id`, School: `POST`, `PATCH`, `DELETE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| locations         | `GET /locations`, `GET /locations/:id`, School: `POST`, `PATCH`, `DELETE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| indoor-places     | `GET /buildings/:id/indoor-places`, School and owner tools: `POST`, `PATCH`, `DELETE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| search            | `GET /search?q=`, `GET /search/recent`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| bookmarks         | `GET /bookmarks`, `PUT /bookmarks/:locationId`, `DELETE /bookmarks/:locationId`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| classes           | `GET /classes`, `GET /classes/next`, governor: `POST`, `PATCH` (mark cancelled or moved)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| assignments       | `GET /assignments`, governor: `POST`, `PATCH`, `DELETE`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| announcements     | `GET /announcements`, committee, HOD, Dean, School: `POST`, `PATCH`, `DELETE`; founder: platform notices                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| events            | `GET /events`, same posters as announcements                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| notifications     | `GET /notifications`, `POST /notifications/:id/read`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| reports           | `POST /reports`, School (location reports) and founder (app bugs): `GET /reports`, `PATCH /reports/:id`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| feedback          | `POST /feedback` (to the user's school), HOD, Dean and School: `GET /feedback`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| imports           | School: `GET /imports/templates/:kind`, `POST /imports/:kind/preview`, `POST /imports/:id/commit`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| uploads           | `POST /uploads/sign` (signed Cloudinary upload)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| waitlist          | `POST /api/waitlist` (Next.js route; requires consent, honeypot and minimum fill time; saves to Supabase; replies "already registered" for repeats). Founder reads entries at `/api/founder/waitlist` after Supabase Auth verifies the founder's role.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| newsletter        | `POST /newsletter/subscribe` (sends a confirmation email), `GET /newsletter/confirm?token=`, `POST /newsletter/unsubscribe` (also reached from the link in every email); public, rate limited; stored in the waitlist database                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| assistant         | `POST /assistant/chat` (rate limited; answers from the Catlas knowledge base; no personal data sent to the AI)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| admin             | dashboards and student lists by scope; `GET /api/admin/students` (Next.js route; cursor paginated; class governors see own department and level, HOD/committee see own department by level, Deans see own faculty, VC sees own school; founder gets `FOUNDER_COUNTS_ONLY`; every list view is audit logged)                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| audit             | audit log writes and reads (who may read it is an open question)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| jobs              | `POST /jobs/:name` (scheduler only, requires `CRON_SECRET`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

Buildings, locations and indoor places are stored in Supabase tables for now.
Next.js route handlers own VC building, location and indoor place CRUD and photo
signing until the Express API is set up:

- `GET /api/admin/buildings`, `POST /api/admin/buildings`,
  `PATCH /api/admin/buildings/:id`, `DELETE /api/admin/buildings/:id` (VC only;
  every query and write is scoped to the VC's own school; cross-school rows
  return 404; create, update and delete are audit logged).
- `GET /api/admin/locations`, `POST /api/admin/locations`,
  `PATCH /api/admin/locations/:id`, `DELETE /api/admin/locations/:id` (same VC
  rules; a location must reference a building in the same school).
- `GET /api/admin/indoor-places`, `POST /api/admin/indoor-places`,
  `PATCH /api/admin/indoor-places/:id`, `DELETE /api/admin/indoor-places/:id`
  (same VC rules; an indoor place must reference a building in the same school
  and requires a floor and name; type, description and photo are optional).
- `POST /api/admin/uploads/sign` (VC only; returns a short-lived signed
  Cloudinary image upload for `buildings`, `locations` or `indoor-places` inside
  the VC school folder; returns 503 `UPLOADS_NOT_CONFIGURED` until Cloudinary
  server keys are set).

Deleting a building also deletes its locations and indoor places through
database cascades. Old Cloudinary images are removed on a best-effort basis when
a photo is replaced or removed, and when a building is deleted.

Student and guest place reads are Next.js route handlers backed by the same
Supabase tables until the Express API is set up. Every response sets
`Cache-Control: no-store`:

- `GET /api/student/places` requires a signed-in student session; the school
  always comes from the session, never the client. It returns that school's
  buildings and locations as places.
- `GET /api/student/places/:id` returns a building with its locations and indoor
  places, or a location with its sibling locations and indoor places in the same
  building. Invalid or cross-school IDs return 404 `PLACE_NOT_FOUND`.
- `GET /api/guest/places?school_id=` is public and requires a valid school UUID.
  It returns only that school's visitor-accessible locations, with no indoor
  places.
- `GET /api/guest/places/:id?school_id=` returns one visitor-accessible
  location; buildings and other locations return 404.

All four routes return 503 `PLACES_NOT_CONFIGURED` when the Supabase server
config is missing, 503 `PLACES_UNAVAILABLE` when Supabase cannot be reached, 502
`PLACES_QUERY_FAILED` when a query fails, and 400 `INVALID_INPUT` for a missing
or invalid guest `school_id`. Student routes also reject non-student roles
(`FORBIDDEN_ROLE`) and accounts still required to change their password
(`PASSWORD_CHANGE_REQUIRED`).

Search and Near me call the student places endpoint from the browser and use the
device location; Home and the location detail page load places on the server.
Bookmarks and recent searches are kept only on the device (`localStorage`) for
now, not on the server.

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

1. School downloads the CSV template for locations, buildings or indoor places.
2. School uploads the file to `preview`. The API validates every row and returns
   row-level errors. Nothing is saved.
3. If the file is clean, School calls `commit`. The import is all-or-nothing and
   written to the audit log.
4. Cells starting with `=`, `+`, `-` or `@` are neutralised, file size is
   limited, and `school_id` always comes from the account.

## Jobs

Job endpoints are called by the scheduler only. They require `CRON_SECRET`, are
idempotent, and log IDs and counts, never personal data. Jobs: `level-rollover`,
`session-lock`, `graduation-recommendation`, `reminders`, `retention-cleanup`.

## Logging

Log request IDs, user IDs, route and status. Never log names, phone numbers,
matric numbers, staff IDs, emails, passwords or tokens.
