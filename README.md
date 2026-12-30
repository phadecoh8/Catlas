# Catlas — Campus Navigation System

A navigation platform for higher institutions in Nigeria. Students and visitors
search for any place on campus, see what it looks like and what is inside, and
get guided there on a live 2D map.

> Status: pre-development. Rollout starts with Federal University of Oye, Ikole
> Campus in Nigeria, then the rest of Nigeria universities. Long-term scale
> target: 300,000+ users. The demo expects fewer than 2,000.

## What it does

- **Search any campus location.** Typos still find results (similar matches),
  otherwise "not found" is shown.
- **Location card.** Building photo, building name, bookmark icon, the offices
  and classes inside, and a description of what the building is for. Saved
  places are stored in the signed-in student's account.
- **Live route guidance.** A 2D map with your current location, a red
  destination pin, the red route trail and the distance in kilometres. On
  arrival: "Congratulations, you have reached your final destination."
- **Off-trail help.** If you leave the route, the app says it is readjusting and
  draws a new one.
- **Works through network drops.** Catlas's own data for a searched location is
  saved on the device, so GPS guidance to it keeps working. Map tiles are not
  cached.
- **Inside buildings.** Offices and rooms are mapped by hand, first as a
  directory (building, floor, rooms), later as floor plans if schools provide
  them.
- **Class updates and assignments.** Class governors post class time and venue
  (which will have the map direction pinned to the class details), and where and
  when to submit assignments. Students see only what matches their department
  and level and are notified of class updates in-app.
- **Next class button.** The homepage shows your next class with a button that
  opens the map to its venue.
- **Class changes.** Governors mark classes cancelled or moved, and students are
  notified in-app.
- **Announcements and events.** Posted by HODs, Faculty and the School Admin for
  their own scope.
- **Report a problem and feedback.** Flag a wrong location, photo or office
  detail, or an app bug. Send feedback to your school.
- **Enrollment review.** The School dashboard uploads a student-list CSV and
  reviews pending, accepted or declined signups. Matching student-list details
  auto-accept students on signup or upload.
- **Newsletter.** Visitors subscribe from the landing footer with double opt-in
  through Sendliberty and Supabase; the founder writes, previews and sends
  newsletters to confirmed subscribers with unsubscribe links.
- **Low data mode.** Small images, no animations and the map loads on tap, for
  slow connections.
- **Catlas AI assistant.** Customer service answers questions about Catlas, and
  General assistant answers any other question.
- **Cat messages.** A crying cat for errors, a happy cat for arrival, account
  created and email verified, and a cat on the 404 and empty screens.
- **Extras:** bookmarks ("most bookmarked" ranking), in-app notifications, dark
  mode.

## Who uses it

| User           | Login              | Access                                                                                                                                                                                                            |
| -------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fresher        | Email and password | Full campus. Green "not fully verified" badge until a matric number is added                                                                                                                                      |
| Student        | Email and password | Full campus. Blue "fully verified" badge                                                                                                                                                                          |
| Class governor | Personal login     | Created by HOD. Posts classes and assignments; sees students in own department and level                                                                                                                          |
| HOD            | Personal login     | Created by Faculty. Sees students in own department, one section per level; posts department announcements and events; cannot post classes; creates governors                                                     |
| Faculty        | Personal login     | Created by School. Sees students of every department in the faculty; posts faculty announcements and events; creates HOD accounts                                                                                 |
| School Admin   | Personal login     | Created by Founder. Sees the whole school; reviews enrollment; sets session dates; manages school locations and buildings; bulk CSV uploads; posts school-wide announcements and events; creates Faculty accounts |
| Founder        | Personal login     | Sees all schools and user counts per school; creates School accounts; adds faculties and departments during the demo; corrects a student's level when asked                                                       |

Every user picks their **school** at login and lands in that school's own space.
New users verify their email with a 6 to 10 digit code and a one-click link sent
through Sendliberty (Supabase Send Email Hook). Dashboard accounts follow the
hierarchy Founder, School, Faculty, HOD, class governor: each parent dashboard
creates only accounts below it and hands over a one-time temporary password that
must be changed at first login. Dashboard roles can change their password from
their account page and use forgot password from `/meh/login`.

**Student enrollment review:** email verification confirms control of the email
address. The School dashboard uploads a student-list CSV; matching signups or
pending profiles are auto-accepted. Other students stay pending and are held at
`/enrollment-status` until the School accepts or declines them. Pending and
declined students cannot enter the student app.

## Academic session

- The School Admin sets the **session end date**. After it, uploads of events,
  classes and assignments stop.
- The School Admin sets the **new session date**. On that day every student
  moves up one level.
- Graduating students: the system recommends deleting their data, with an
  advisory note from the Gemini API (no personal data is sent to it). Only after
  the School Admin approves is it deleted, following a 7-day recovery window. If
  not approved, accounts stay active for 30 days.
- Users can delete their own account any time from Settings. It is deleted after
  some follow up questions.

## Pages

- **Landing page:** a white and blue, map-centered introduction with an animated
  2D walking route, place-search preview, Search/See inside/Find your way steps,
  building details, class updates, visitor access, FAQ, waitlist links at
  `/join`, and newsletter signup in the footer.
- **Legal pages:** `/privacy-policy` and `/terms-of-service`, plus
  `/settings/privacy-policy` and `/settings/terms-of-service`, render the shared
  privacy policy and terms content.
- **Login:** email address and password, email verification, forgot password,
  forced password change, and admin entry at `/meh/login`. School selection,
  JAMB Reg. No and matric number are sign-up and enrollment details, not login
  names.
- **App pages:** a shared Catlas logo header with a time-of-day greeting and the
  signed-in user's surname, notifications, theme control and an Account profile
  button; a shared footer with Home, Search, Classroom, Settings and Catline.
  Home shows real events, announcements, saved places and the session school
  name beside the location pin.
- **Admin content:** School, Faculty, Department/HOD and Class Governor
  dashboards post persisted announcements, events, class updates and assignments
  within their own scope. Posted items respect the school session lock, and
  Cloudinary-backed account photos are editable from Account.
- **Homepage:** Near me, Central Library, Labs by faculty and Saved shortcuts;
  Events and Announcements sections. Near me searches nearby campus buildings
  from the user's device location.
- **Catline:** an AI assistant page opened from the final paw-print footer icon.
  It has two agents: Customer service answers questions about Catlas from the
  curated knowledge base, and General assistant answers any other question. It
  offers suggested prompts, voice input where the browser supports it, and a
  Pictures, Files or Videos attachment picker (attachments stay on the device
  and are not sent yet). It redacts known personal details before calling Gemini
  and falls back to matching FAQ answers when `GEMINI_API_KEY` is not set or
  Gemini is unavailable.
- **Search:** category filter chips (most bookmarked, mini mart, and so on), in
  the style of Spotify's search page
- **Classroom:** class details and assignments for the user's department and
  level
- **Settings:** Account (photo, surname and first name, school, department,
  password change, delete account), Feedback (to the dashboard scopes), privacy
  policy, terms of service, low data mode, Log out. Catlas does not use
  usernames.
- **Admin dashboards:** Supabase Auth sign-in for every role at `/meh/login`,
  forgot-password access and a dedicated admin password page. The Founder
  creates School accounts; School creates Faculty accounts; Faculty creates HOD
  accounts; HOD creates class governor accounts. Each new account gets a
  one-time temporary password that must be changed at first login. Scoped
  student lists are available to class governors, HODs, Faculty and School. The
  School dashboard also reviews enrollment and uploads student-list CSVs; the
  Founder dashboard lists subscribers and sends newsletters to confirmed
  subscribers.

## Pilot scope

- **Faculty of Engineering:** Mechanical Engineering, Material Engineering
- **Faculty of CIESA:** Mechatronics Engineering, Computer Engineering

The founder adds faculties and departments during the demo; later Faculty
dashboards add departments to their faculty. More departments (Civil,
Agriculture and Bio material, Electrical, Systems Engineering) come later.

**Demo and test run:** the founder's own department is the demo, with fake demo
accounts for every role. The founder supplies the building names, photos and
information. Demo accounts are deleted before launch.

**Future versions:** Faculty-managed departments, floor-plan indoor maps,
offline campus paths, email notifications (Sendliberty limits), and payments.

## Tech stack

| Layer               | Choice                                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Language            | TypeScript, python                                                                                                                 |
| Frontend            | Next.js, Tailwind CSS, shadcn/ui                                                                                                   |
| Icons and animation | lucide-react, Motion                                                                                                               |
| Backend             | Node.js + Express                                                                                                                  |
| Database            | PostgreSQL with Drizzle ORM for the app; Supabase PostgreSQL for the separate waitlist database                                    |
| Auth                | Supabase Auth for students and all admin roles; Next.js route handlers own business rules and scope checks until Express is set up |
| Email               | Sendliberty (via Supabase Send Email Hook and newsletter)                                                                          |
| Images              | Cloudinary                                                                                                                         |
| AI assistant        | Gemini API, free tier to start (graduation advice, customer service, onboarding)                                                   |
| Maps and routing    | OpenStreetMap tiles (Leaflet) with OSRM or OpenRouteService walking routes (2D only)                                               |
| Package manager     | pnpm                                                                                                                               |
| Quality             | ESLint with Stylistic rules (formats code), Prettier (non-code files), Conventional Commits                                        |
| CI and security     | GitHub Actions (secret scanning, dependency checks, CodeQL, ZAP)                                                                   |
| Hosting             | Phase 1: Vercel (frontend and backend) with a managed Postgres; move up later when funded                                          |

## Design

- **Colour split:** white 60%, blue 20%, ash `#333333` 10%, black `#000000` 10%
- **Buttons:** solid blue; the background gets lighter on hover
- **Minor colours:** red for errors and the route trail, emerald for success,
  light grey borders
- **Typography:** Arial for body and UI, Times New Roman for headings, using the
  device system fonts (no font files are shipped)
- **Cards** lift up on hover with a shadow; **icons** are lightly animated (the
  location icon bobs)
- **Logo:** a blue campus building with a location icon (black and ash)
- **Icons and animation:** icon package and Motion; no emojis anywhere in the
  project
- **Dark mode:** supported

Exact values live in `apps/web/src/styles/tokens.css`. Blue is `#1D4ED8`
(lighter `#2563EB` on hover). The owner provides the website designs and the
layout is copied exactly. The reference screens are described in
`docs/DESIGN.md`.

## Project structure

Top-level shape only. Every file is listed in `docs/FILE-STRUCTURE.md`. Folders
end with `/`. Generated files (such as migrations) are shown for completeness
there.

```
catlas/
├── README.md
├── AGENTS.md
├── CLAUDE.md
├── GEMINI.md
├── CODEX.md
├── SECURITY.md
├── CONTRIBUTING.md
├── CHANGELOG.md
├── .gitignore
├── .prettierrc
├── .prettierignore
├── package.json
├── pnpm-workspace.yaml
├── docs/
│   └── (product, design, data model, API and operations docs)
├── .github/
│   └── (CI workflows, dependabot, CODEOWNERS, PR template)
└── apps/
    ├── web/          Next.js: landing page, student app and dashboards
    │   ├── public/
    │   └── src/
    └── api/          Express: /api/v1, database, jobs and services
        └── src/
```

## Getting started

These steps work once the project is scaffolded. The landing page is built
first: see `docs/LANDING-PAGE-PLAN.md`.

Requires Node.js (LTS) and pnpm.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env
cp apps/api/.env.example apps/api/.env
# fill in the values in both .env files
pnpm --filter @catlas/api db:migrate
pnpm dev
```

Create a Supabase project for auth, profiles, enrollment, newsletter and the
waitlist, then run `apps/web/supabase/schema.sql` in its SQL editor. Existing
projects run `apps/web/supabase/school-content-migration.sql`,
`apps/web/supabase/semester-content-expiry-migration.sql`, then
`feedback-migration.sql`, `student-features-migration.sql`,
`notification-dismissals-migration.sql`,
`role-hierarchy-enrollment-migration.sql` and `newsletter-migration.sql` as
needed. Create the founder Auth user in Supabase Auth and add its founder
`profiles` row, then sign in at `/meh/login`; the founder creates School
accounts from `/admin/founder/accounts`, School creates Faculty accounts,
Faculty creates HOD accounts, and HOD creates class governor accounts. Set
`FOUNDER_EMAIL` to the founder account's email. Add the Supabase project URL,
publishable key and secret key to `apps/web/.env`. Keep the secret key private.
The legacy anon and service-role keys are supported as fallbacks. All passwords
are managed by Supabase Auth and must not be committed to the repository.

The waitlist form includes name, school, faculty, department, level, email, and
required privacy consent. The privacy policy and terms of service pages are
live; owner and legal review is still recommended before launch.

## Environment variables

All secrets live in `.env` files, which are never committed. Each app has a
`.env.example` with empty values.

**apps/api/.env.example**

```
PORT=
DATABASE_URL=
JWT_ACCESS_SECRET=
CRON_SECRET=
RESEND_API_KEY=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
GEMINI_API_KEY=
FOUNDER_EMAIL=
FRONTEND_URL=
```

**apps/web/.env.example**

```
NEXT_PUBLIC_API_URL=
NEXT_PUBLIC_OSM_TILE_URL=
OPENROUTE_SERVICE_API_KEY=
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=
SITE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
FOUNDER_EMAIL=
SL_API_KEY=
SL_FROM_EMAIL=
SEND_EMAIL_HOOK_SECRET=
GEMINI_API_KEY=
```

The base OpenStreetMap tiles need no key. Set `NEXT_PUBLIC_OSM_TILE_URL` only
when you move to a tile provider or self-host. The routing key
(`OPENROUTE_SERVICE_API_KEY`) stays server-side. Restrict any tile-provider key
to the Catlas domains. Sendliberty uses `SL_API_KEY` for auth emails and
newsletter sends; custom sender-domain, SPF, DKIM and DMARC work is deferred.
`GEMINI_API_KEY` stays server-side and powers Catline when set. When it is
missing, Catline answers from matching FAQ entries and says so.

## Security

Every pull request runs lint, type-check, tests and build, plus secret scanning,
dependency checks and code scanning. A weekly scan attacks a staging copy of the
app. Details are in `docs/DEVSECOPS.md`. To report a vulnerability, see
`SECURITY.md`.

## Roadmap

1. Build the landing page first, then the app with demo logins and test run
2. At launch, turn waitlist entries into accounts
3. Data protection work (Nigeria Data Protection Act), scheduled backups with a
   restore test, a staging deployment, error monitoring and uptime alerts
4. Marketing
5. Payments and billing once buyers are found

## Conventions

- Conventional Commits (`feat:`, `fix:`, `chore:`)
- Readable code: one item per line, enforced by ESLint Stylistic rules
- Tests with Vitest
- No emojis in code, UI, commits or docs

## Brand

The website uses `logo-light.png` on light surfaces and `logo-dark.png` on dark
surfaces. Both files live in `apps/web/public/`; `logo-light.png` is also the
favicon.

## Docs

- `AGENTS.md`: the main instructions for AI coding agents (`CLAUDE.md`,
  `GEMINI.md` and `CODEX.md` point to it)
- `docs/PRODUCT.md`: what Catlas does, roles, login, pages, dashboards, demo
  data, future versions
- `docs/DESIGN.md`: colours, fonts, cats, logo, design references
- `docs/DESIGN-PROMPTS.md`: prompts for generating the app designs, landing page
  and images
- `docs/LANDING-PAGE-PLAN.md`: the landing page build plan, owner inputs and
  draft copy
- `docs/MAP.md`: the OpenStreetMap setup for the real app map, routing and GPS
- `docs/DATA-MODEL.md`: tables, fields, data retention
- `docs/FILE-STRUCTURE.md`: every file and folder
- `docs/ARCHITECTURE.md`: how the system fits together
- `docs/API.md`: API conventions and endpoint plan
- `docs/DEVSECOPS.md`: CI, security checks and hardening
- `docs/GLOSSARY.md`: terms used in the project
- `SECURITY.md`: how to report a vulnerability
- `CONTRIBUTING.md`: how to contribute
- `CHANGELOG.md`: what changed and when

## License

Source-available under the Catlas Parent-Project Attribution License 1.0
(`LICENSE`). You may read, run, copy, fork, change and ship this project,
including for money, as long as you credit Catlas as the parent project and
Fadero Joshua (phadecoh) as its author, with a working link to
https://github.com/phadecoh8/Catlas, in your repository, your README and your
product. The Catlas name, logo and cat characters stay with the owner and may
not be reused as another brand. There is no warranty.
