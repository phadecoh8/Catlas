# Changelog

All notable changes to Catlas are recorded here. The format follows Keep a
Changelog, and versions follow Semantic Versioning.

## [Unreleased]

### Added

- Catline AI assistant at `/catline`: the Customer service agent answers
  questions about Catlas from the curated knowledge files in
  `apps/api/src/modules/assistant/knowledge/`, and the General assistant agent
  answers any other question; messages go to `POST /api/assistant/chat`, which
  calls Gemini REST with the server-only `GEMINI_API_KEY` and falls back to
  matching FAQ entries and a clear FAQ-sourced label when the key is missing,
  the free tier is busy or Gemini fails; known personal details in messages are
  redacted before any Gemini request, the reply shows a privacy notice when a
  detail was removed, requests are rate limited per student, and the chat labels
  Catline as an AI assistant with a thinking state and clear send state
- Catline chat upgrades: the mic button now turns browser speech recognition
  into editable message text, the plus button asks whether to attach Pictures,
  Files or Videos and filters the file picker to match, and the empty chat shows
  short suggested prompts for the current agent; attachments stay on the device
  and are not sent yet
- Tests for assistant personal-data redaction, knowledge loading, FAQ fallback,
  Gemini request handling, validation, local development previews, rate limits,
  agent definitions, the assistant client, voice input helpers and the Catline
  chat composer
- Dedicated card-list pages for Faculties and Classrooms from the Home explore
  cards
- Local development Search preview now shows the empty state without requiring
  an authenticated student session
- Future map requirement: allow routes to start outside campus and lead to a
  campus destination such as a school gate
- Home location label now reports the device coordinates and distance to the
  nearest school-mapped building
- Automatic email verification when the final code digit is entered or a full
  code is pasted
- Role hierarchy and parent-created dashboard accounts: Founder creates School
  accounts, School creates Faculty accounts, Faculty creates HOD accounts and
  HOD creates class governor accounts from their Accounts pages via
  `/api/admin/accounts`, with one-time temporary passwords shown once and forced
  password change at first login; removed the Staff role and department
  committee, and renamed Dean to Faculty
- Admin password access: forgot-password link on `/meh/login` and a dedicated
  `/admin/account/password` page
- Enrollment review: optional matric number at signup, student-list CSV upload
  and School review (pending, accepted, declined) via `/api/admin/enrollment`
  and `/api/admin/enrollment/upload`; matching student-list entries auto-accept
  signups and pending profiles, and pending or declined students are held at
  `/enrollment-status`
- Newsletter: footer signup with double opt-in, Supabase
  `newsletter_subscribers`, confirmation and unsubscribe result pages, founder
  subscriber list and composer, Cloudinary newsletter covers and Sendliberty
  delivery with per-subscriber unsubscribe links
- Privacy policy and terms of service content on the marketing and Settings
  routes
- Supabase migrations `role-hierarchy-enrollment-migration.sql` and
  `newsletter-migration.sql`; tests for enrollment matching, newsletter forms
  and parent-created accounts
- Supabase Auth for every login, with small session, profile and cookie modules
  replacing the single Auth.js file; Auth.js and `next-auth` removed
- Switched maps and routing from Google Maps to OpenStreetMap: Leaflet raster
  tiles, OSRM or OpenRouteService walking routes, and dependency-free Haversine
  distance helpers in `apps/web/src/lib/geo.ts`; added `docs/MAP.md` with the
  full setup
- Replaced the self-hosted Arimo and Tinos font files with the device system
  fonts
- Admin sign-in now lives at `/meh/login`, rejects student accounts and points
  them to `/login`; the old admin login route and unused dependencies were
  removed
- Dashboard account creation for the founder, first-login password change at
  `/change-password`, scoped student lists at `/api/admin/students` and the
  minimal `audit_log` table for account creation, password changes and
  student-list access
- A founder overview lists school-level counts only and blocks the founder from
  individual student lists
- Supabase migration for buildings, locations and indoor places, with school
  isolation, coordinate checks, indexes, update timestamps and service-role-only
  access
- School building and location editors at `/admin/school/buildings` and
  `/admin/school/locations`, backed by school-scoped Next.js routes with audit
  logging, cascade deletes and signed Cloudinary photo uploads
- Student place read side wired to the interim Supabase tables: school-scoped
  student routes at `/api/student/places` and `/api/student/places/:id`,
  rate-limited visitor-only guest routes at `/api/guest/places` and
  `/api/guest/places/:id`, search with real categories, tabs and local recent
  searches, location details with real photo and inside places, local-device
  bookmarking, Near me sorted by device distance, and a Home pin label that
  names the nearest building or reports denied and unavailable location states
- Tests for the student place helpers and components, guest and student place
  routes, search page, Near me, location card and indoor list, bookmark button
  and Home location label
- The navigate page at `/navigate/[id]` lazy-loads a 2D Leaflet map on demand
  (after a tap in low data mode), shows the destination pin, user location, red
  route trail and distance, handles denied or unavailable GPS with a nearby
  start picker, follows the off-trail, reroute, arrival and weak-GPS rules, and
  falls back to straight-line distance and compass direction when routing is
  unavailable
- `POST /api/route` proxies OpenRouteService walking routes with the server key,
  student auth and rate limiting, never caching route responses; saved offline
  place data and low data preference stay on the device
- Signup verification accepts the configured 6 to 10 digit Supabase OTP length
  instead of assuming 6 digits, fixing failed signups followed by email rate
  limiting
- Tests for the map components, route proxy, off-trail and arrival state
  machine, offline place cache, polyline helpers and verification code lengths
- School indoor places editor at `/admin/school/indoor-places` with
  school-scoped Next.js CRUD routes at `/api/admin/indoor-places`, audit
  logging, signed Cloudinary uploads under the new `indoor-places` kind, and
  building deletes that also clean up indoor place photos
- Map-click coordinate picker in the School building and location editors: it
  loads OpenStreetMap tiles only after a tap, fills latitude and longitude from
  a map click or the device location, and shares tile helpers in
  `lib/osm-map.ts`
- Tests for the indoor places routes and editor, map picker and OSM helpers
- Tests for the code that exists: token signing and verification, password
  hashing, the error and pagination contracts, the role and auth middleware, the
  student login form, the waitlist form and the waitlist route
- A longer timeout for the bcrypt tests, so parallel CI runs do not fail on the
  default five-second limit
- `it.todo` entries for the features whose modules are still stubs, so the
  intent is recorded and nothing pretends to pass untested code
- `LICENSE` with the Catlas Parent-Project Attribution License 1.0: forks and
  reuse, including commercial use, are allowed only while they credit Catlas as
  the parent project
- Rebuilt the landing page around the animated campus route, product discovery,
  class updates, and staggered scroll reveals
- Mobile-first Catlas landing page with an animated walking route and arrival
  notification preview
- Responsive landing page with countdown, animated route illustration, FAQ,
  waitlist form and optional newsletter
- Separate PostgreSQL waitlist and newsletter tables with validation and double
  opt-in routes
- Founder sign-in and a protected paginated waitlist dashboard
- Project documentation: `README.md`, `AGENTS.md`, `CODEX.md`, `LICENSE`,
  `SECURITY.md`, `CONTRIBUTING.md`, `docs/`
- Planned scope for the pilot: Faculty of Engineering and Faculty of CIESA
- Planned features: campus search with map routing, location cards with indoor
  details, class updates and assignments, class changes, next class button,
  announcements and events, report a problem, low data mode, bulk upload,
  account deletion
- Landing page spec (built first): header with Join waitlist, hero, looping map
  animation, about, FAQ, newsletter and footer
- Planned: account page, feedback to the school, Catlas AI assistant (customer
  service and onboarding), cat error and success animations, red route trail
  with off-trail readjusting
- Decided: landing animation as SVG, immediate account deletion, Continue as
  guest button to a demo page, readable one-item-per-line code style
- Decided: ESLint Stylistic rules enforce the readable code style; audit-log
  entries for deleted users are anonymised
- Documentation rebuilt from scratch, with a full file-by-file project structure
  in `README.md` and `AGENTS.md`
- Documentation split so coding agents can read it: `AGENTS.md` (core rules)
  plus `docs/PRODUCT.md`, `DESIGN.md`, `DATA-MODEL.md`, `FILE-STRUCTURE.md` and
  `DEVSECOPS.md`; `CLAUDE.md`, `GEMINI.md` and `CODEX.md` point to `AGENTS.md`
- Decided: class governors keep their class as levels rise; classes are posted
  one at a time; waitlist fields; walking routes with GPS fallbacks; self-hosted
  look-alike fonts; public repository for now; demo faculties and departments
- Design prompts for the app, landing page and images in
  `docs/DESIGN-PROMPTS.md`
- Decided: hover blue `#2563eb` and accessible text colours; Neon Postgres for
  the waitlist database; newsletter subscribers stored in Supabase; double
  opt-in and spam protection on the landing forms; 12-month audit log retention;
  the founder and School read the audit log; home screen shows Legend and
  Category cards; optional building opening hours; move off Vercel when the
  first school pays
- Added `docs/LANDING-PAGE-PLAN.md` with owner inputs, build order and draft
  copy
- Planned security setup: GitHub Actions for CI, secret scanning, dependency
  checks, code scanning and DAST
- LinkedIn icon in the landing footer
- Small blurred launch countdown under the hero early access button, with the
  date in one constant in `hero-countdown.tsx`
- Owner-supplied product logo `Four columns.png`, copied to
  `apps/web/public/logo-light.png` and `logo-dark.png`, shown in the header,
  footer and join page brand marks; the light variant is the favicon and app
  icon

### Changed

- Replaced the malformed Search clear mark with the icon package's close icon
- Passwords now require 6 to 8 characters, an uppercase letter, a number and one
  of `#$%&*!`; generated admin temporary passwords follow the same rule

### Decided

- Stack: Next.js, Express, PostgreSQL with Drizzle, Supabase Auth, Sendliberty,
  Cloudinary, OpenStreetMap (Leaflet, 2D)
- First hosting on Vercel, moving up later
- Licence: Catlas Parent-Project Attribution License 1.0, which allows forks and
  reuse, including commercial use, only with clear credit to Catlas as the
  parent project
- Auth: students sign in with email and password, and JAMB and matric numbers
  identify enrollment rather than acting as login names. Supabase Auth owns all
  sessions; server route handlers keep business rules and scope checks
