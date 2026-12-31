# Catlas Product Spec

What Catlas does and how it behaves: roles, login, pages, features, dashboards,
demo data, future versions and roadmap. Read this before building or changing a
feature.

## Roles, accounts and login

Every dashboard role has a **personal login** (no shared school password).

| Role                      | Created by                 | Signs in with      | Lands on             |
| ------------------------- | -------------------------- | ------------------ | -------------------- |
| Founder                   | The owner in Supabase Auth | Email and password | Founder dashboard    |
| School                    | Founder dashboard          | Email and password | School dashboard     |
| Faculty (one per faculty) | School dashboard           | Email and password | Faculty dashboard    |
| HOD                       | Faculty dashboard          | Email and password | Department dashboard |
| Class governor            | HOD dashboard              | Email and password | Governor dashboard   |
| Student                   | Self sign-up               | Email and password | Student app          |

**Account handover.** The owner creates the founder Auth user in Supabase and
hands the login over when the person is ready. Do not store per-user passwords
in `.env`; that file is only for app secrets. Dashboard accounts follow a strict
hierarchy: the Founder creates School accounts, School creates Faculty accounts,
Faculty creates HOD accounts, and HOD creates class governor accounts. Each
creator enters the account details and scope in their dashboard and receives a
one-time temporary password shown once, plus a matching profile row with its
role and campus scope. The temporary password is never stored or logged in plain
text. The user must change it at first login. From the account page, users can
request a password reset email and choose a new password without their old one.
The first-login temporary-password flow still requires the temporary password.

**Guest access** is available from the public `/guest` page without an account.
Guests can search and view only locations marked visitor-accessible. The School
dashboard manages this flag when adding or editing locations; each school
chooses which of its places guests can see. If a school has not marked any
locations visitor-accessible, the guest page shows an empty state.

**Students**

- Students sign in with their verified email address and password. JAMB and
  matric numbers identify enrollment; they are not login names.
- At sign-up the user gives surname, first name, phone number, school, faculty,
  department, level, email and password. JAMB Reg. No and matric number are
  optional for freshers. Catlas does not use usernames.
- Before the account is created, show a consent line that links to the privacy
  policy and terms of service, as data protection law requires.
- **Level is self-declared.** If a student's level is wrong, they send feedback
  and it reaches the founder dashboard, where the owner corrects it.
- **Enrollment review.** Email verification confirms control of the email
  address. The School dashboard uploads a student list CSV and reviews student
  signups. Signup details that match an uploaded student-list entry (email, JAMB
  registration number, matric number, or department, level, surname and first
  name) are accepted automatically; uploading a list also auto-accepts matching
  pending profiles. Students that do not match stay pending for the School to
  accept or decline. Pending and declined students cannot enter the student app;
  they see `/enrollment-status` with a status check and sign-out.

**Supabase Auth** verifies email addresses and manages passwords and refresh
sessions for students and dashboard accounts. The `profiles` table holds each
account's role and campus scope, plus `must_change_password` for the forced
first-login password change. Sendliberty delivers auth emails through a
server-side Send Email Hook: the hook route sends a 6 to 10 digit verification
or password recovery code and one-click link to the account address. Password
changed notices and notification emails are deferred future work.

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
notifications through Sendliberty are deferred future work; when added, keep
email volume sensible (batch or digest where possible).

**Login and session flow (decided)**

Supabase Auth owns passwords, email verification and refresh sessions for every
signed-in account. The `profiles` table stores role and campus scope; a database
trigger assigns the student role, while dashboard profiles keep their role.
`@supabase/ssr` keeps the Supabase session in httpOnly cookies and refreshes it
in the Next.js proxy, so tokens are not exposed to browser JavaScript. Server
route handlers enforce business rules and role, school, faculty, department and
level scope; Express will take over when it is set up.

1. A student signs up with email, password and their school, faculty, department
   and level. Dashboard roles use email and password at `/meh/login`, which
   rejects student accounts and points them to `/login`.
2. The Next.js signup route sends validated details to Supabase Auth. A database
   trigger creates a student profile with the `student` role and an enrollment
   status of `accepted` when the details match a student-list entry for the
   school, otherwise `pending`; user metadata cannot assign an admin role.
3. Supabase calls its Send Email Hook (`/api/auth/email-hook`), which sends the
   verification email through Sendliberty to the signup address. The email
   carries a verification code and a one-click link. Opening the link fills the
   code on `/verify-email` and verifies automatically; the student can also type
   the code. Accepted students go straight to `/home`.
4. After verification or sign-in, accepted students land on the student home
   page. Pending or declined students are sent to `/enrollment-status` until the
   School reviews their record.
5. Supabase SSR reads and refreshes the session on the server. Row-level
   security limits profile reads to the signed-in user, and logout revokes the
   Supabase session.
6. Dashboard roles sign in through Supabase Auth at `/meh/login`, which also
   links to forgot password. Members of every admin role can change their
   password at their account page. A dashboard account created with a temporary
   password must change it at `/change-password` before continuing. The profile
   role chooses the role-specific dashboard, and the server checks scope on
   every business request.

The Supabase project URL and publishable key are browser-safe. Keep the Supabase
secret key on the server for waitlist reads, and keep `JWT_ACCESS_SECRET` on the
backend for access tokens signed by Express.

## Who sees what

| Role           | Student info visible (name, matric number, phone number)                                                                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Class governor | Students in their own department and level only                                                                                                                                                                                 |
| HOD            | Students in their own department, shown as a section per level (100 to 500)                                                                                                                                                     |
| Faculty        | Students of every department in their faculty                                                                                                                                                                                   |
| School         | All students in the school, including enrollment review                                                                                                                                                                         |
| Founder        | School-level counts only (registered users per school). One exception: from a feedback item the founder can see that student's name and declared level and correct the level. Every such correction is written to the audit log |

Rules:

- Collect only what is needed. Phone numbers and matric numbers are personal
  data.
- Log every dashboard access to student lists in the audit log.
- Only class governors post class updates and assignments, and only for their
  own department and level. HODs, Faculty and School can view but cannot post
  them.
- **Announcements and events** are posted by HOD, Faculty and School for their
  own scope: HOD for their department, Faculty for their faculty, School for the
  whole school. The founder sends platform notices only (for example
  maintenance). Class governors cannot post them. Event forms include a banner
  image and a choice of no location, an on-campus building or location, or an
  outside-campus location with address or directions. Dashboard forms guide
  admins to explain content clearly for students and require an event end date
  and time. Announcements have an end date and stop appearing to students after
  that date. Finished events are removed from upcoming events; finished class
  updates are removed from student class lists. Student Events and Home show
  event banners and locations; notifications fall back to campus, outside or
  venue text.
- **Feedback** sent by users from Settings goes to the HOD, Faculty and School
  dashboards of the user's school, and to the founder dashboard.
- **Report a problem** items go to the School dashboard of the student's school.
  The founder can see reports across all schools.
- **Audit log:** the founder reads the log for all schools. The School reads
  only their own school's log. No other role can read it.

## Academic session, levels and graduation

- The **School sets the start and end dates for both semesters** per school.
  The second semester end date is the session end date. After that date,
  uploads of events, classes, assignments and announcements are blocked.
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
- **Newsletter:** a signup box in the landing footer where people subscribe with
  their email to get updates. It uses double opt-in through Sendliberty and
  Supabase: a confirmation email is sent and the address is added only after the
  link is clicked. Every newsletter email has an unsubscribe link. The founder
  writes and sends newsletters to confirmed subscribers from the Founder
  dashboard, with an optional Cloudinary cover image; sending is audit logged
  without logging subscriber emails.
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
- **Legal pages:** the privacy policy and terms of service routes are live at
  `/privacy-policy` and `/terms-of-service` and from Settings at
  `/settings/privacy-policy` and `/settings/terms-of-service`. The owner and a
  legal reviewer should review the text against the Nigeria Data Protection Act
  2023 before launch. A lawyer's review is recommended.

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
- **Login:** school selection, email address and password, email verification,
  forgot and reset password, forced password change for temporary passwords, and
  admin entry at `/meh/login`. Email and password fields show their label icon
  (mail or padlock), and every password field has a show/hide eye toggle with an
  accessible label.
- **Forgot and reset password:** `/forgot-password` accepts an email address and
  always shows the same generic confirmation, so it never reveals whether an
  account exists. The auth email sends a code and a
  `/reset-password?email=...&code=...` link. Opening the link verifies the
  recovery code automatically, then asks for a new password of 6 to 8 characters
  with an uppercase letter, a number and one of `#$%&*!`. The authenticated
  reset route updates the password, clears `must_change_password` and writes an
  audit entry. Rate limiting shows a clear cooldown message.
- **Admin delete confirmations:** deleting posted content, class updates or
  assignments opens an in-app confirmation dialog instead of a browser confirm
  prompt, showing the same confirmation message and cancel/delete actions.
- **App shell:** every student app page uses the same header and footer. The
  header shows the Catlas logo and name, a time-of-day greeting with the
  signed-in user's surname in Africa/Lagos time, notifications, a theme toggle
  and a profile button that opens Account. The toggle switches between Light
  (Sepia) and Dark (Midnight). Settings also links to a dedicated Theme page.
- **Homepage:** the Go somewhere shortcuts open Near me, Central Library
  details, Labs by faculty, and Saved places. It also includes Events and
  Announcements sections, alongside recent searches, the Next class card, a
  Legend row of faculty tiles, and Category cards of building types. HODs post
  for their department, Faculty for their faculty, and the School for the whole
  school. Students see items scoped to their school and academic scope.
- **Explore cards:** Faculties opens `/faculties` for signed-in students and
  lists every faculty in the student's school with its departments, keeping the
  student's own faculty in a separate **Your faculty** section above the other
  faculties. The school comes from the student's session, never from a browser
  request. Classrooms opens
  `/classrooms` and lists matching school-mapped places as cards that open place
  details. Offices remains a search shortcut. Essentials opens `/essentials` and
  lists the school's essential places in four categories (CBT centre, ICT
  centre, Mini mart and Relaxation centre), with category tabs and cards that
  open place details.
- **Home location label:** after location permission is granted, use the actual
  device coordinates. Show the coordinates and distance to the nearest
  school-mapped building, using the school name in the distance label. Do not
  display the school name as if it were the user's current location.
- **Near me:** the home shortcut opens nearby search. It uses the user's
  location to find and show nearby campus buildings, ordered by distance. Ask
  for location permission when needed and explain when location is unavailable.
- **Footer tabs:** Home, Search, Classroom and Settings.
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
- **Next class button:** the homepage shows the soonest upcoming class from the
  weekly timetable or individual class posts (time, course, venue). A linked
  campus venue opens its map route, and the timetable link opens Classroom. If
  there is no upcoming class, show the calm cat empty state.
- **Classroom:** time, venue and course, scoped to the user's department and
  level. Class governors can upload a CSV weekly timetable that repeats every
  week until replaced; students in the matching school, department and level see
  it on Home and Classroom. Uploading replaces the full timetable for that class
  and validates every row before saving. Individual class posts remain available
  for impromptu lessons and changes.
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
  indoor places. Location rows whose category is one of the four essential
  categories appear on Essentials. Provide a downloadable template. Validate
  every row with Zod and show a preview with row-level errors before anything
  is saved. Import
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
    the HOD, Faculty, School and founder dashboards; the founder can correct the
    student's declared level from the feedback item.
- **Extras:** bookmarks, campus events, class reminders, and Light (Sepia) and
  Dark (Midnight) themes.

## Catlas AI assistant (Catline)

Catline lives in the student app at `/catline`. The student page has two agents,
chosen from the Agents menu in the sidebar:

1. **Customer service:** answers questions about Catlas from the curated Catlas
   knowledge base (`apps/api/src/modules/assistant/knowledge/`), not from the
   open web. This covers what Catlas is, its features, who it is for, how it
   helps, how to use the app, common problems, fixes and the FAQ.
2. **General assistant:** answers any other question on any topic using Gemini's
   general knowledge. If asked about Catlas, it points to Customer service.

Graduation advice for the admin side (see Academic session) is still planned for
a future update.

Rules:

- Customer service answers only from the curated knowledge files, never from the
  open web or general knowledge.
- General assistant may use general knowledge for questions outside Catlas, but
  must be honest when it does not know and must not present legal, medical or
  financial information as professional advice.
- Both agents have no access to student data, accounts or any action. They never
  change anything.
- Personal details such as names, emails, phone numbers, passwords, verification
  codes, JAMB registration numbers, matric numbers and student IDs are not sent
  to Gemini. Known details in a message are removed before the request is sent
  and the reply shows a short privacy notice.
- If Customer service cannot help, it points to Report a problem for place, map,
  photo, office, room or app issues, or to Feedback to reach the user's school.
- Catline is labelled as AI. Requests are rate limited per account.
- It uses the Gemini API (free tier to start) when `GEMINI_API_KEY` is set. When
  the key is missing, the free tier is busy or Gemini fails, Customer service
  answers from matching FAQ entries and says so, and General assistant says it
  is unavailable right now.
- Everything users type is treated as untrusted (prompt injection). Chats stay
  on the user's device in browser storage. Message text is sent to the server
  route only to get a reply.
- The chat box has a mic button for voice input where the browser supports it.
  Speech becomes editable text in the message box before sending.
- The plus button asks whether to attach Pictures, Files or Videos. Attachment
  names stay on the device and are not uploaded or read by Catline yet.
- The empty chat offers short suggested prompts for the selected agent.
- Catline has its own footer tab.
- Local development may preview the student route and send messages without a
  session, like the other student previews. Production requires an accepted
  student session.

## Routing, navigation and indoor mapping

- Outdoor routes use OpenStreetMap tiles for the map and OSRM or
  OpenRouteService for walking routes. Setup is in `docs/MAP.md`.
- **Who edits what:** schools add and edit locations, essential places (CBT
  centres, ICT centres, mini marts and relaxation centres) and buildings
  (including photos and visitor access) in the School dashboard. The owner maps
  building interiors by hand for now; the School dashboard may later get the
  same editor.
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
Reported problems, Audit log and Newsletter subscribers. The newsletter composer
writes or uploads HTML/text content, previews the email, supports an optional
Cloudinary cover upload, and sends to confirmed subscribers, showing sent and
failed counts. Account creation lives in each parent role's Accounts section:
Founder creates School accounts, School creates Faculty accounts, Faculty
creates HOD accounts, and HOD creates class governor accounts. In local
development, `/admin/preview` links to the Founder, School, Faculty, Department
and Class governor dashboard previews. Preview pages do not load or change real
records.

1. **Founder:** all schools and registered-user counts per school, creation of
   School accounts, adding faculties and departments for a school (during the
   demo), app-bug reports, the waitlist list, feedback (including requests to
   correct a student's level), the audit log for all schools, and newsletter
   subscribers and sending.
2. **School:** school-wide student section, enrollment review and student-list
   CSV upload, creation of Faculty accounts, user feedback, session dates, a
   location and building editor (add, edit, photos, visitor access), bulk CSV
   upload, reports about locations, graduation approvals, school-wide
   announcements and events, and the school's audit log.
3. **Faculty:** student section for the faculty, creation of HOD accounts, user
   feedback; faculty announcements and events.
4. **Department (HOD):** each level 100 to 500 as a section, creation of class
   governor accounts, user feedback; department announcements and events. Cannot
   post classes.
5. **Class governor:** own department and level; upload or replace the weekly
   timetable, and post individual class updates and assignments.

## Pilot scope and demo

Faculties and departments for now:

- **Faculty of Engineering:** Mechanical Engineering, Material Engineering
- **Faculty of CIESA:** Mechatronics Engineering, Computer Engineering

During the demo the owner adds faculties and departments. Later, Faculty
dashboards add departments to their faculty (future version). The other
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
  Faculty, School, student). Demo data is clearly fake, the school is flagged
  `is_demo`, and all demo accounts are deleted before launch.
- The seed lives in `apps/api/src/db/seed.ts` with data in
  `apps/api/src/db/seed-data/`.

## Future versions

- **Routes from outside campus:** let a user start a walking route from their
  current location beyond the campus boundary and navigate to a campus
  destination, such as a school gate. Do not limit future route starts to the
  campus area.
- **Catline graduation advice:** answer graduation questions for the admin side
  from the Catline knowledge base once the graduation flow is further along. The
  student-facing Customer service and General assistant agents are live.
- **School contributions:** add a contribution page to the website where other
  schools can add themselves to the Catlas school list and take care of the
  setup work for their school. Plan the contribution flow later.
- **Email notifications and account emails (Sendliberty):** send notification
  digests and deadline reminders by email, and add password reset and password
  changed notices. In-app notifications and reminders work now; email delivery
  is deferred because of the Sendliberty free-tier limits and until the email
  content and scheduling are ready.
- **Faculty dashboard:** add and edit departments in the faculty.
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
