# Catlas Product Spec

What Catlas does and how it behaves: roles, login, pages, features, dashboards,
demo data, future versions and roadmap. Read this before building or changing a
feature.

## Roles, accounts and login

Every dashboard role has a **personal login** (no shared school password).

| Role                         | Created by (for now)       | Signs in with              | Lands on             |
| ---------------------------- | -------------------------- | -------------------------- | -------------------- |
| Founder                      | The owner in Supabase Auth | Email and password         | Founder dashboard    |
| School                       | Founder dashboard or seed  | Email and password         | School dashboard     |
| Dean (one per faculty)       | Founder dashboard or seed  | Email and password         | Dean dashboard       |
| HOD and department committee | Founder dashboard or seed  | Email and password         | Department dashboard |
| Class governor               | Founder dashboard or seed  | Email and password         | Governor dashboard   |
| Student                      | Self sign-up               | Email and password         | Student app          |
| Visitor                      | No account                 | "Continue as guest" button | Demo page            |

The **Staff** role is planned for a future version (see Future versions).

**Account handover.** The owner creates the founder Auth user in Supabase and
hands the login over when the person is ready. Do not store per-user passwords
in `.env`; that file is only for app secrets. Dashboard accounts are created
from the founder dashboard (or a seed script) with a one-time temporary password
shown once, plus a matching profile row with its role and campus scope. The
temporary password is never stored or logged in plain text. The user must change
it at first login. Later, each role may create the accounts below it.

**Visitors**

- The login page has a school selector and a separate **Continue as guest**
  button. The selector chooses the school, then the button opens
  `/guest?school=<id>`. No sign-up, no email, no account.
- The guest page lets a visitor search visitor-accessible places and use a
  visitor-only 2D campus map, with place details shown inline. It only returns
  the chosen school's locations marked as visitor-accessible.
- A guest has no classroom, assignments, bookmarks, notifications, account or
  map links to protected student pages. Recent guest searches stay on the device
  only (`catlas:guest-recent-searches`).
- The guest page does not use the student app shell or bottom navigation. Its
  header shows the Catlas logo, a Guest badge, the theme control and a sign-in
  link.
- The guest map respects low data mode, waiting for a tap before loading map
  tiles and showing location permission states.
- Guest endpoints are rate limited.

**Students**

- Students sign in with their verified email address and password. JAMB and
  matric numbers identify enrollment; they are not login names.
- At sign-up the user gives surname, first name, phone number, school, faculty,
  department, level, email and password. JAMB Reg. No is optional for freshers.
  Catlas does not use usernames.
- Before the account is created, show a consent line that links to the privacy
  policy and terms of service, as data protection law requires.
- **Level is self-declared.** If a student's level is wrong, they send feedback
  and it reaches the founder dashboard, where the owner corrects it.
- **Enrollment review is deferred for now.** Email verification confirms control
  of the email address, and the new student can enter the student app straight
  away. The school review that accepts or declines signups can be added back
  later without changing the signup choices.

**Supabase Auth** verifies email addresses and manages passwords and refresh
sessions for students and dashboard accounts. The `profiles` table holds each
account's role and campus scope, plus `must_change_password` for the forced
first-login password change. EmailJS delivers auth emails through a server-side
Send Email Hook: the signup hook route sends a 6 to 10 digit verification code
and one-click link to the signup address. Email notifications and account
security emails (password reset and password changed notices) are deferred
future work.

**Notifications** are in-app only for now. The student notification feed
combines new and updated announcements, events, class updates and assignments
with upcoming reminders (events and assignments 7 days ahead, classes 24 hours
ahead; cancelled classes are excluded). Notifications are ordered newest first
by the time the source content was created or updated. They are scoped to the
student's school, faculty, department and level. Students can mark one or all as
read, and the header unread badge updates as soon as a notification is opened,
marked read or cleared. Clearing notifications durably hides the current feed
for that student without marking it read, so new or edited content appears
later. Visiting the notifications page does not clear the badge. Email
notifications through EmailJS are deferred future work; when added, keep email
volume sensible (batch or digest where possible).

**Login and session flow (decided)**

Supabase Auth owns passwords, email verification and refresh sessions for every
signed-in account. The `profiles` table stores role and campus scope; a database
trigger assigns the student role, while dashboard profiles keep their role.
`@supabase/ssr` keeps the Supabase session in httpOnly cookies and refreshes it
in the Next.js proxy, so tokens are not exposed to browser JavaScript. Server
route handlers enforce business rules and role, school, faculty, department and
level scope; Express will take over when it is set up.

1. A student signs up with email, password and their school, faculty, department
   and level. Visitors use **Continue as guest** and do not create accounts.
   Dashboard roles use email and password at `/meh/login`, which rejects student
   accounts and points them to `/login`.
2. The Next.js signup route sends validated details to Supabase Auth. A database
   trigger creates a student profile with the `student` role; user metadata
   cannot assign an admin role.
3. Supabase calls its Send Email Hook (`/api/auth/email-hook`), which sends the
   verification email through EmailJS to the signup address. The email carries a
   verification code and a one-click link. Opening the link fills the code on
   `/verify-email` and verifies automatically; the student can also type the
   code. On success the student goes straight to `/home`.
4. After verification or sign-in, the student lands on the student home page.
   Enrollment review by the school is deferred for now.
5. Supabase SSR reads and refreshes the session on the server. Row-level
   security limits profile reads to the signed-in user, and logout revokes the
   Supabase session.
6. Dashboard roles sign in through Supabase Auth at `/meh/login`. A dashboard
   account created with a temporary password must change it at
   `/change-password` before continuing. The profile role chooses the
   role-specific dashboard, and the server checks scope on every business
   request.

The Supabase project URL and publishable key are browser-safe. Keep the Supabase
secret key on the server for waitlist reads, and keep `JWT_ACCESS_SECRET` on the
backend for access tokens signed by Express.

## Who sees what

| Role              | Student info visible (name, matric number, phone number)                                                                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Class governor    | Students in their own department and level only                                                                                                                                                                                 |
| HOD and committee | Students in their own department, shown as a section per level (100 to 500)                                                                                                                                                     |
| Dean              | Students of every department in their faculty                                                                                                                                                                                   |
| School            | All students in the school                                                                                                                                                                                                      |
| Founder           | School-level counts only (registered users per school). One exception: from a feedback item the founder can see that student's name and declared level and correct the level. Every such correction is written to the audit log |

Rules:

- Collect only what is needed. Phone numbers and matric numbers are personal
  data.
- Log every dashboard access to student lists in the audit log.
- Only class governors post class updates and assignments, and only for their
  own department and level. HODs, committees, Deans and the School can view but
  cannot post them.
- **Announcements and events** are posted by every dashboard role except class
  governors, each for their own scope: HOD and committee for their department,
  Dean for their faculty, School for the whole school. The founder sends
  platform notices only (for example maintenance). Class governors cannot post
  them.
- **Feedback** sent by users from Settings goes to the HOD, Dean and School
  dashboards of the user's school, and to the founder dashboard.
- **Report a problem** items go to the School dashboard of the student's school.
  The founder can see reports across all schools.
- **Audit log:** the founder reads the log for all schools. The School reads
  only their own school's log. No other role can read it.

## Academic session, levels and graduation

- The **School sets the session end date** per school. After that date, uploads
  of events, classes, assignments and announcements are blocked for that school.
- The **School sets the new session start date.** On that day a scheduled job
  moves every student up one level (100 to 200, and so on). The job must be safe
  to run twice.
- The final level differs by department (for example 400 or 500). Make it a
  setting.
- **Class governors are not reassigned.** Their level rises automatically with
  their students on the new-session date, so a governor stays with their own
  class.
- **Graduating students** are those at the final level when the session ends.
- The system produces a **graduation recommendation** listing the accounts and
  data to delete. The list is built by a plain rule. The AI (Gemini API) only
  adds an advisory note tagged "yes" or "review" and never decides.
- Send the AI **no personal data**: no names, phone numbers, matric numbers or
  emails. Send only anonymised counts and IDs. Free-tier prompts may be used by
  Google to improve its products.
- The **School approves** it (the "head of the database"). Nothing is deleted
  without that approval, and the approval is written to the audit log.
- After approval, accounts are deactivated at once and permanently purged after
  a **7-day recovery window**, so a mistaken approval can be undone.
- If it is not approved, those accounts stay active for **30 days**, after which
  the recommendation is raised again. Accounts are never auto-deleted.
- A final-year student who has not graduated (for example a carry-over) must
  never be deleted automatically. The School reviews the list and can remove
  names before approving.

## Landing page (build this first)

The landing page is built before the app and lives at `/`. It uses the
documented Galaxy Black, Seal Gray and Sunrise Yellow palette and a map-centered
layout.

- **Header:** logo and site name on the left; a **Join waitlist** button on the
  right.
- **Hero:** a clear description of Catlas and a 2D animated map showing the
  user's location, destination, walking route and arrival. Under the waitlist
  button sits a small countdown to launch; it stays blurred and blocked from the
  pointer until the owner is ready to show the date. The map animation must not
  load a map library or map tiles.
- **How it works strip:** three short steps with icons: Search, Navigate,
  Arrive. It explains the product at a glance.
- **About section:** explain building details, visitor access, class changes and
  assignment details, as well as who Catlas is for.
- **FAQ section:** the agent writes the questions people are most likely to ask
  about the product. The same text feeds the Catlas AI assistant (see the Catlas
  AI assistant section).
- **Newsletter:** a signup box where people subscribe with their email to get
  updates. Use double opt-in: send a confirmation email and add the address only
  after the link is clicked. Every newsletter email has an unsubscribe link.
  Subscribers are stored in the separate Supabase project.
- **Footer** (follow the footer layout of fildtek.com): name, description,
  social icons (Instagram, Threads, LinkedIn, GitHub, X), and links to the
  privacy policy, feedback and other necessary pages. If the icon package has no
  brand icons, ask before adding another package.
- **Bottom bar:** "Copyright [current year] and all rights reserved" (the year
  comes from code, not typed), the founder's name, and links to the founder's
  GitHub and portfolio.
  - Founder: Fadero Joshua (phadecoh)
  - GitHub: github.com/phadecoh8
  - Portfolio: phadecoh.vercel.app
- **Logo, favicon and social preview:** use `logo-light.png` on light surfaces
  and `logo-dark.png` on dark surfaces. Both files are in `apps/web/public/`,
  and the light variant is the favicon. The Open Graph image still needs making
  so shared links look good.
- **Page quality:** server-rendered, semantic HTML, one `h1`, alt text for
  images, visible focus styles, a skip-to-content link, and
  `prefers-reduced-motion` respected. Set the page title, description, Open
  Graph and Twitter tags, and add `robots` and `sitemap`. Targets on a mid-range
  phone: Lighthouse performance of 90 or more and largest contentful paint under
  2.5 seconds, with the hero image served at the right size in a modern format.
- **Privacy by design:** no tracking cookies, no third-party analytics or ad
  scripts, and system fonts, so no cookie banner is needed. Add one only if that
  changes.
- **Legal pages:** create the routes for the privacy policy and terms of
  service, but do not write their text. They show the normal 404 "not found"
  page until the owner writes them. The owner writes them to follow the law (the
  Nigeria Data Protection Act 2023 and any other applicable law); a lawyer's
  review is recommended.

**Waitlist**

- There is no waitlist page. The header button opens a form where people leave
  their details. The form collects **name, school, faculty, department, level
  and email**, and a required consent checkbox that links to the privacy policy.
- Spam protection without a third-party captcha: a hidden honeypot field, a
  minimum fill time, and rate limiting.
- The waitlist and student authentication use the configured Supabase project.
  Student passwords are managed by Supabase Auth; waitlist entries remain
  separate from student profiles.
- If someone who has already registered submits the form again, tell them they
  have already registered.
- At launch the owner turns waitlist entries into accounts. The agent helps the
  owner plan how when the time comes.

## App pages and features

- **Splash screen:** shows the logo and name for a moment when the app first
  loads.
- **Login:** school selection, email address and password, a **Continue as
  guest** button, email verification, forgot and reset password, forced password
  change for temporary passwords, and admin entry at `/meh/login`. Email and
  password fields show their label icon (mail or padlock), and every password
  field has a show/hide eye toggle with an accessible label.
- **Forgot and reset password:** `/forgot-password` accepts an email address and
  always shows the same generic confirmation, so it never reveals whether an
  account exists. The existing EmailJS template sends a code and a
  `/reset-password?email=...&code=...` link. Opening the link verifies the
  recovery code automatically, then asks for a new password of at least 12
  characters. The authenticated reset route updates the password, clears
  `must_change_password` and writes an audit entry. Rate limiting shows a clear
  cooldown message.
- **Admin delete confirmations:** deleting posted content, class updates or
  assignments opens an in-app confirmation dialog instead of a browser confirm
  prompt, showing the same confirmation message and cancel/delete actions.
- **App shell:** every student app page uses the same header and footer. The
  header shows the Catlas logo and name, a time-of-day greeting with the
  signed-in user's surname in Africa/Lagos time, notifications, a theme menu and
  a profile button that opens Account. The theme menu opens the available theme
  choices. Settings also links to a dedicated Theme page.
- **Homepage:** the Go somewhere shortcuts open Near me, Central Library
  details, Labs by faculty, and Saved places. It also includes Events and
  Announcements sections, alongside recent searches, the Next class card, a
  Legend row of faculty tiles, and Category cards of building types. HODs and
  department committees post for their department, Deans for their faculty, and
  the School for the whole school. Students see items scoped to their school and
  academic scope.
- **Near me:** the home shortcut opens nearby search. It uses the user's
  location to find and show nearby campus buildings, ordered by distance. Ask
  for location permission when needed and explain when location is unavailable.
- **Footer tabs:** Home, Search, Classroom, Settings, Catline.
- **Catline:** the AI assistant page, opened from the final paw-print footer
  tab. It answers questions about Catlas and helps users learn the app. Gemini
  is not connected yet.
- **Search:** search box plus filter chips for general categories (most
  bookmarked, mini mart, and so on), styled like Spotify's search page. For a
  misspelled query, show similar results (fuzzy match with `pg_trgm`). If
  nothing is close, show "not found".
- **Location card** (after tapping a result): building photo, building name,
  bookmark icon, the offices and classes inside, and a description of what the
  building is for. There is no like button. "Most bookmarked" is ranked by
  bookmark count.
- **Campus map (`/map`):** standalone 2D overview of the school's campus
  buildings and places inside the student app shell. It shows one pin per
  coordinate (a building takes precedence when a building and place share the
  same coordinates), lazy-loads Leaflet, places the user's dot when device
  location succeeds and fits nearby users within 25 km into the view, with clear
  permission, timeout, unavailable, unsupported and weak GPS states. Zoom in,
  zoom out and recenter controls sit on the map. Tapping a pin opens a bottom
  sheet with the place name, details, opening hours and description when set,
  plus a **Go to Details** button. Low data mode waits for a tap before loading
  the map.
- **Navigate page (`/navigate/[id]`):** 2D map with the user's current location,
  a red destination pin, the route drawn as a red trail (the same red as the
  pin) and the distance in km. The location icon bobs up and down. A compass
  button and zoom in and zoom out buttons sit on the map, and a bottom sheet
  shows the building name, its opening hours when set, and a **Go to Details**
  button that opens the location card. The route and GPS rules are under
  Navigation behaviour in the routing section.
  - **Off the trail:** if the user leaves the trail, pause for a moment, show
    "Readjusting and redirecting trail", then draw a new route.
  - **Inside buildings:** the trail ends at the building entrance. There is no
    trail inside a building, so the app then offers the building's indoor
    options (floors, offices, rooms) to choose from.
  - **Arrival:** show "Congratulations, you have reached your final
    destination." with the happy cat animation.
- **Offline behaviour:** when a location is searched, save Catlas's own data
  (name, coordinates, photo, building details, indoor details) on the device. If
  the network drops, show that saved information and keep guiding with the
  phone's GPS, using the saved coordinates for distance and direction. Do not
  cache map tiles or routing responses, because the providers' terms restrict
  that. A fully offline turn-by-turn route needs Catlas's own campus path data,
  which is a later phase.
- **Next class button:** the homepage shows the soonest upcoming class that a
  class governor has posted (time, course, venue) with a button that opens the
  map straight to that venue. If no class is posted, show the calm cat empty
  state.
- **Classroom:** time, venue and course, scoped to the user's department and
  level. Classes are posted one at a time, because lessons can be impromptu.
  There is no recurring timetable.
- **Class changes:** a class governor can mark a class as cancelled or moved
  (new time or venue). Students get an in-app notification (email notifications
  are deferred future work), and the classroom list shows a "cancelled" or
  "moved" badge with the old details.
- **Assignments:** class governors post each assignment with course, title,
  deadline, notes and a submission mode. **In school** links the assignment to a
  campus building or location where students submit; **online** asks for
  submission details such as a Google Classroom link, class code or
  instructions. Students see assignments in the classroom area and on the
  assignments page, with in-app reminders. Email reminders are deferred future
  work.
- **Report a problem:** a button on every location card and in the help centre.
  The user picks the place and a type (wrong location, wrong photo, wrong office
  or room details, app bug, other) and may add a note. Reports go to the School
  dashboard for the student's school; the founder can see reports across all
  schools.
- **Low data mode:** a toggle in Settings, also suggested when the connection is
  slow. It loads small images (or none until tapped), turns off animations,
  loads the map only after a tap, and avoids prefetching. Use Cloudinary
  automatic format and quality in every mode.
- **Bulk upload (School dashboard):** CSV upload for locations, buildings and
  indoor places. Provide a downloadable template. Validate every row with Zod
  and show a preview with row-level errors before anything is saved. Import
  all-or-nothing, set `school_id` from the uploader's account and never from the
  file, neutralise spreadsheet formulas (cells starting with `=`, `+`, `-` or
  `@`), limit file size to 1 MB, and write the import to the audit log.
- **Settings:** Preferences (including Account), Feedback, privacy policy, terms
  of service, low data mode, and Sign out.
  - **Account page:** profile photo upload (Cloudinary); surname and first name
    (editable in case of a mistake); school and department (shown); **Change
    password**; **Sign out**; and **Delete account**. Catlas does not collect or
    use usernames.
  - **Delete account:** the user must type "delete account" and tick three
    confirmation checkboxes (account and profile deletion, bookmark and
    notification history removal, and that the action cannot be undone). No
    password re-entry is required. The account and its personal data are then
    deleted from the database immediately, with no waiting period. This cannot
    be undone, so the confirmation screen must say so.
  - **Feedback page:** the user sends feedback to their school. It appears in
    the HOD, Dean, School and founder dashboards; the founder can correct the
    student's declared level from the feedback item.
- **Extras:** bookmarks, campus events, class reminders, and Dark, Sepia, AMOLED
  and Midnight themes.

## Catlas AI assistant

One assistant, powered by the Gemini API (free tier to start), with four jobs:

1. **Graduation advice** for the admin side (see Academic session).
2. **Customer service:** answer questions about Catlas and common problems.
3. **Teach new users** how to use the website (a first-run guide).
4. **Know Catlas:** what it is, its features, who it is for, how it helps, and
   the FAQ.

Rules:

- It answers only from a curated Catlas knowledge base
  (`apps/api/src/modules/assistant/knowledge/`), not from the open web.
- It has no access to student data, accounts or any action. It never changes
  anything.
- Send it no personal data (see Academic session).
- If it cannot help, it points to Report a problem or the user's school.
- Label it clearly as an AI assistant. Rate limit it, and fall back to the FAQ
  when the free tier is unavailable.
- Treat everything users type as untrusted (prompt injection). Chats stay on the
  user's device (browser storage only) and are never sent to the server.
- Catline is opened from its own footer tab. The assistant page does not send
  messages until the Gemini service is connected.

## Routing, navigation and indoor mapping

- Outdoor routes use OpenStreetMap tiles for the map and OSRM or
  OpenRouteService for walking routes. Setup is in `docs/MAP.md`.
- **Who edits what:** schools add and edit locations and buildings (including
  photos and visitor access) in the School dashboard. The owner maps building
  interiors by hand for now; the School dashboard may later get the same editor.
- **Indoor, phase 1 (now): directory.** Building, then floor, then offices and
  rooms, each with a photo, description and "how to reach it from the entrance"
  steps. The owner maps interiors by hand. Do not auto-generate them.
- **Indoor, phase 2 (later): floor plans.** If a school supplies building plans,
  add a floor-plan image per floor with pinned rooms.
- Build indoor display behind a small interface so phase 2 can replace phase 1
  without rewriting pages. Store rooms as `IndoorPlace`; add a `FloorPlan` and
  pin coordinates later.

**Navigation behaviour (decided; numbers are defaults the owner can tune)**

- **Route mode:** walking.
- **Location permission denied:** do not block the user. Show the destination
  pin, the building details and a short message on how to turn location on.
  Offer a "Where are you now?" search to pick a nearby building as the starting
  point, then draw the route from it. Without a live position there is no live
  trail and no arrival detection.
- **Weak or inaccurate GPS, or the user is indoors:** show a small "GPS signal
  is weak" notice, keep the last good position, and do not trigger re-routing.
- **Off-trail detection:** the user counts as off the trail only when they are
  farther from it than 30 m (or twice the reported GPS accuracy, whichever is
  larger) for at least 5 seconds. After a re-route, wait at least 20 seconds
  before another. After 5 automatic re-routes in one trip, stop and show a
  **Re-route** button instead.
- **Arrival:** within 20 m of the destination or building entrance, show the
  arrival message.
- **Cost control:** one route request when navigation starts, and re-routes only
  as above. Set a monthly budget with alerts and daily quotas on the routing and
  tile services. Limit route requests per user. Never cache route responses.
- **If routing fails or the quota is used up:** show the straight-line distance
  and a compass direction to the destination, with the building details and a
  short message. No trail.

## Dashboards

The Founder dashboard sidebar includes Dashboard, Waitlist, Schools, Feedback,
Reported problems, Audit log and Newsletter subscribers. Account creation and
faculty/department setup are not separate Founder sidebar sections. In local
development, `/admin/preview` links to the Founder, School, Dean, Department and
Class governor dashboard previews. Preview pages do not load or change real
records. Newsletter updates has a separate composer for writing or uploading
HTML/text content and previewing an email. Delivery to confirmed subscribers
requires the newsletter email endpoint, which is not implemented yet.

1. **Founder:** all schools and registered-user counts per school, creation of
   dashboard accounts, adding faculties and departments for a school (during the
   demo), app-bug reports, the waitlist list, feedback (including requests to
   correct a student's level), the audit log for all schools, and the newsletter
   subscribers.
2. **School:** school-wide student section, user feedback, session dates, a
   location and building editor (add, edit, photos, visitor access), bulk CSV
   upload, reports about locations, graduation approvals, school-wide
   announcements and events, and the school's audit log.
3. **Dean:** student section for the faculty, user feedback; faculty
   announcements and events.
4. **Department (HOD and committee):** each level 100 to 500 as a section, user
   feedback; department announcements and events. Cannot post classes.
5. **Class governor:** own department and level; post class updates and
   assignments, one at a time.

## Pilot scope and demo

Faculties and departments for now:

- **Faculty of Engineering:** Mechanical Engineering, Material Engineering
- **Faculty of CIESA:** Mechatronics Engineering, Computer Engineering

During the demo the owner adds faculties and departments. Later, deans add
departments to their faculty from the Dean dashboard (future version). The other
departments from the first plan (Civil, Agriculture and Bio material,
Electrical, Systems Engineering) come later. Keep the data model general.

**Demo and test run**

- The owner's own department is the demo. Expect fewer than 2,000 users, so
  Vercel is enough.
- The owner provides the building names, building photos and building
  information. Agents must not invent building data or use stock photos of real
  buildings. The seed uses clearly marked placeholders until the owner supplies
  the real data.
- Seed a demo school with demo accounts for each role (class governor, HOD,
  Dean, School, student, guest). Demo data is clearly fake, the school is
  flagged `is_demo`, and all demo accounts are deleted before launch.
- The seed lives in `apps/api/src/db/seed.ts` with data in
  `apps/api/src/db/seed-data/`.

## Future versions

- **Staff role:** a Role field on the login page (Staff or Student), staff ID
  sign-in and verification, staff sign-up fields, a Staff section in the School,
  Dean and department dashboards, and full campus access for staff.
- **Email notifications and account emails (EmailJS):** send notification
  digests and deadline reminders by email, and add password reset and password
  changed notices. In-app notifications and reminders work now; email delivery
  is deferred until the EmailJS templates are ready.
- **Dean dashboard:** add and edit departments in the faculty.
- Floor-plan indoor maps (if schools supply plans).
- Catlas's own campus path data for fully offline routes.
- Other departments, faculties and schools.
- Payments and billing, including what counts as a "registered user".

## Roadmap

- **Now (demo phase):** fewer than 2,000 users, hosted on Vercel, using the
  owner's department.
- Step 1: build the landing page.
- Step 2: build the app features with demo logins and test run them.
- At launch: turn waitlist entries into accounts.
- After the test run and before marketing:
  - Data protection work (Nigeria Data Protection Act: consent, retention,
    privacy policy and terms, and a lawyer's review)
  - Backups: scheduled automatic database backups, plus a restore test to prove
    they work
  - Staging: a separate test deployment (own database, own keys) used for
    previews and the weekly security scan
  - Monitoring: error tracking (such as Sentry's free tier) and an uptime check
    that alerts the owner
- Before growing beyond the demo: a shared rate-limit store (in-memory limits do
  not work across serverless instances), database connection pooling, a paid
  hosting plan (the free Vercel plan is not for commercial use), and a review of
  repository visibility. Move off the first hosting setup when the first school
  pays or users pass a few thousand; Railway or a VPS are the likely next homes.
- When buyers are found: payments and billing.
