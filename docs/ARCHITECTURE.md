# Catlas Architecture

How the pieces of Catlas fit together. Rules and decisions live in `AGENTS.md`
and `docs/PRODUCT.md`; this file explains the shape of the system.

## Overview

```
Browser (phone)
    |
    v
Next.js frontend (Vercel)  <-- Supabase session cookie (httpOnly)
    |                           |
    |                           +--> Supabase Auth, profiles, enrollment,
    |                           |    waitlist and newsletter (separate project)
    |                           |    Send Email Hook + newsletter Sendliberty
    |                           v
    |                           /api/auth/email-hook --> Sendliberty
    |
    | server calls with access token
    v
Express API (/api/v1)  -----> PostgreSQL (Drizzle)
    |                            |
    |                            +--> Cloudinary (signed uploads)
    |                            +--> OpenStreetMap tiles and OSRM/OpenRouteService
    |                                 (walking routes, 2D only)
    |                            +--> Gemini API (no personal data)
    |
    +--> Scheduler endpoints (CRON_SECRET)
```

The browser also loads Leaflet and the OpenStreetMap tiles directly on the
navigate page only, with the OSM attribution kept visible.

## Components

- **Frontend (Next.js):** landing page, student pages and the dashboards. Reads
  Supabase SSR session cookies and the role from `profiles`. Calls the API from
  the server side so tokens never reach browser JavaScript.
- **Landing page:** the public page at `/`, built first. Its waitlist form
  submits through a Next.js route handler to a separate Supabase project.
- **API (Express):** owns app business rules and scope checks. It verifies the
  signed-in identity before applying role, school, faculty, department and level
  rules. Supabase Auth owns credentials and refresh sessions for all roles.
  Organised as modules, each with routes, controller, service and schema. Admin
  and student endpoints are currently Next.js route handlers until the Express
  API is set up.
- **Database (PostgreSQL):** one database for all schools; every school-scoped
  row carries `school_id`. `pg_trgm` powers fuzzy search.
- **Supabase:** provides Auth for all roles and a separate PostgreSQL project
  for profiles, school enrollment options, student list entries, newsletter
  subscribers and waitlist entries. The profile trigger always assigns the
  student role and sets `enrollment_status` to `accepted` for details matching a
  student-list entry or `pending` otherwise; admin profiles are created by their
  parent role's dashboard. Pending and declined students are held at
  `/enrollment-status` until the School reviews them. Row-level security limits
  profile reads and updates. `@supabase/ssr` stores session cookies and
  refreshes them in the Next.js proxy. Supabase's Send Email Hook calls
  `/api/auth/email-hook`, which verifies the hook signature and sends auth
  verification and recovery emails through Sendliberty using server-only keys.
  The newsletter routes use the same Supabase project and a separate Sendliberty
  template for double opt-in confirmations and founder sends. Next.js reads
  waitlist entries with server-side `fetch` and a server-only Supabase secret
  key. Legacy anon and service-role keys are supported as fallbacks. The project
  also holds the interim buildings, locations, indoor places, announcements,
  events, class updates, assignments and bookmarks used by the School dashboard
  and student app until the Express API is set up. Next.js route handlers read
  and write those tables: student reads require a signed-in student session and
  filter by the session's school and scope.
- **Jobs:** level rollover, session lock, graduation recommendation, reminders,
  retention cleanup. All are safe to run twice.
- **Images:** stored on Cloudinary. The database keeps the `public_id` and URL.
  Until the Express API is set up, `POST /api/admin/uploads/sign` signs School
  building, location and indoor place photo uploads, content event-banner
  uploads, founder newsletter-cover uploads and signed-in user avatar uploads
  from a Next.js route handler; the Cloudinary API secret stays server-side.
- **Admin place editors:** the School dashboard at `/admin/school/buildings`,
  `/admin/school/locations`, `/admin/school/essentials` and
  `/admin/school/indoor-places` manages campus buildings, locations, essential
  places and indoor places. Essential places use the shared location editor
  with the four fixed essential categories. The building and location editors
  share a map-click coordinate picker that loads OpenStreetMap tiles only after
  a tap and can also use the device location.
- **Dashboards and accounts:** Founder creates School accounts, School creates
  Faculty accounts, Faculty creates HOD accounts and HOD creates class governor
  accounts from their Accounts pages. Each new account gets a one-time temporary
  password shown once and must change it at `/change-password`. Admin roles can
  also change their password at `/admin/account/password` and use forgot
  password from `/meh/login`. School's Verification page handles student-list
  CSV uploads and enrollment review.
- **Catlas AI assistant (Catline):** the student page at `/catline` sends the
  selected agent (`customer-service` or `general`) and recent messages to
  `POST /api/assistant/chat`, a Next.js route handler until the Express API is
  set up. The route verifies the student session (local development previews are
  allowed), rate limits per user, redacts known personal details, loads the
  curated knowledge files from `apps/api/src/modules/assistant/knowledge/`
  (included in the Next build via `outputFileTracingIncludes`) for Customer
  service only, and calls Gemini through REST with the server-only
  `GEMINI_API_KEY`. Customer service answers only from the knowledge base;
  General assistant answers any other question using general knowledge. When the
  key is missing or Gemini is unavailable, it falls back to matching FAQ entries
  and labels the answer as FAQ-sourced, or says the General assistant is
  unavailable for non-Catlas questions. Chats stay in browser storage. The
  assistant never sees account records, cannot perform actions, and treats user
  messages as untrusted text.

## Multi-school model

One deployment serves many schools. Isolation is enforced in the API, not by
separate databases:

1. Every request carries a verified identity (role, school, faculty, department,
   level).
2. Middleware applies the scope for that role (see `docs/PRODUCT.md`, Who sees
   what).
3. Queries always filter by `school_id`, plus faculty, department and level
   where relevant.
4. `school_id` for scoped writes comes from the logged-in account, never from
   the request body or an uploaded file.
5. Tests prove that one school, department or level cannot read another's data.

## Request flow (student opens a location)

1. Student searches. The API runs a fuzzy search limited to the student's school
   and returns matches, or "not found".
2. Student opens the location card. The API returns photo, building details,
   offices and classes inside.
3. Student taps navigate. The map loads (lazy), the route comes from OSRM or
   OpenRouteService, and Catlas saves its own location data on the device.
4. If the network drops, the saved data and the phone's GPS keep guiding the
   student with distance and direction.
5. If the student leaves the trail, the app shows "Readjusting and redirecting
   trail" and draws a new route.
6. On arrival, the congratulations message appears with the happy cat.

Until the Express API is set up, the student read side runs on Next.js route
handlers and Supabase tables. Search queries the signed-in student's school
places, the location page shows the real building photo, details, rooms and
indoor places, and Near me sorts buildings by distance from the device after
location permission. Home shows the student's session school name beside the pin
after location permission, persisted announcements, events and bookmarks. Recent
searches stay on the device.

## Login and sessions

Summarised from `docs/PRODUCT.md` (Login and session flow): Supabase Auth
verifies email addresses, manages passwords and rotates refresh tokens for
students and dashboard accounts. It sends signup and recovery emails through the
Send Email Hook route, which delivers a 6 to 10 digit code and one-click link
with Sendliberty. The signup link opens `/verify-email` with the code filled in
and verifies automatically, then sends accepted students to `/home`; typing the
code on the page does the same. Pending or declined students are held at
`/enrollment-status`. Student signups are auto-accepted when their details match
an uploaded student-list entry, or when the School later uploads a matching
list; the School reviews other signups. `@supabase/ssr` keeps the session in
httpOnly cookies and refreshes it in the proxy (skipping the refresh call when
no Supabase auth cookie is present). `getSession()` is memoized per request with
React `cache()`, and `(app)` and `admin` routes have loading skeleton boundaries
so navigation renders immediately while server data loads. Dashboard roles sign
in at `/meh/login`, which links to forgot password; student accounts are
rejected and pointed to `/login`. Dashboard accounts created with a temporary
password must change it at `/change-password` before continuing, and admins can
change their password from `/admin/account/password`. Dashboard accounts follow
the creation hierarchy Founder, School, Faculty, HOD, class governor. Server
route handlers check role and scope on business requests. Student routes require
a signed-in student session and accepted enrollment. Guest access is deferred to
a future version.

## Academic session lifecycle

1. School sets the session end date. Posting of classes, assignments,
   announcements and events is blocked for that school.
2. School sets the new session date. A job raises every student's level by one.
3. A job builds the graduation recommendation by rule. Gemini adds an advisory
   note using anonymised data only.
4. The School approves. Accounts are deactivated at once and purged after 7
   days. Without approval they stay active for 30 days and the recommendation is
   raised again.

## Offline and low data

- Catlas's own location data is saved on the device when a location is searched.
- Map tiles and route responses are not cached.
- Low data mode serves small images, turns off animations and loads the map only
  on tap.

## Environments

| Environment         | Purpose                                                                                       | Data             |
| ------------------- | --------------------------------------------------------------------------------------------- | ---------------- |
| Local               | Development                                                                                   | Seeded demo data |
| Preview and staging | A Vercel preview for every pull request; a separate staging comes later; weekly security scan | Demo data only   |
| Production          | Real schools                                                                                  | Real data        |

The demo school is flagged `is_demo`, uses the owner's own department, and is
removed before launch.

**Branching:** `main` is production. Work happens on short-lived branches
(`feat/...`, `fix/...`), each merged through a pull request that gets a Vercel
preview and must pass CI. A long-lived `staging` branch is added when real
schools are onboarded.

## Hosting plan

Phase 1: Vercel for frontend and backend, with a managed Postgres (and a second
one for the waitlist). The demo expects fewer than 2,000 users, so this is
enough. The frontend and backend are two Vercel projects, each with its own root
directory and environment variables. Later: move the backend and databases to a
platform such as Railway or a VPS. The backend stays portable (plain Express,
configuration from environment variables).

## Scaling notes for 300,000+ users

- Index `school_id`, `department_id`, `level` and the trigram column used for
  search.
- Paginate every list.
- Cache read-heavy, rarely changing data (locations, buildings) at the edge or
  in memory where safe.
- Use Cloudinary automatic format and quality; lazy-load images and the map.
- Batch emails and use digests for reminders.
- Watch tile and routing usage; the public OSM tile server is rate-limited, so
  use a tile provider or self-host for production traffic.

## Security layers

Described in `docs/DEVSECOPS.md`: CI checks, secret scanning, dependency checks,
code scanning, DAST, pipeline hardening and app-level hardening (headers, CORS
allowlist, rate limits, input validation, role and scope guards, audit log,
scoping tests).

## Data retention

Default 30 days for recent searches, read notifications, closed reports,
unverified accounts and admin-deactivated accounts. Self-deleted accounts are
removed at once. Audit logs are kept longer, and entries for deleted users keep
only an anonymised ID. Details in `docs/DATA-MODEL.md`.
