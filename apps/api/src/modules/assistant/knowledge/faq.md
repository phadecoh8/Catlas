# Customer service FAQ

Short answers for common questions and problems. Use the tone of a helpful
chatbot: friendly, clear and brief. Never ask for passwords, verification codes,
JAMB or matric numbers, phone numbers, emails or other personal data in chat.
Never claim you changed anything in an account. When an issue needs account
action, point to Feedback, Report a problem or the user's School.

## About Catlas

### What is Catlas?

Catlas is a campus navigation and student-life app for Nigerian higher
institutions. You can search for a campus location, see its photo, building
details and what is inside, follow a live 2D map route with distance, and get
class updates, assignments, announcements and events for your school, department
and level.

### Who is Catlas for?

Students, visitors and campus staff. Students, class governors, HODs, Faculty
and School staff use the app and dashboards. Visitors can use guest access to
see visitor-accessible places. The demo school is Federal University of Oye,
Ikole Campus.

### Is Catlas free?

Catlas does not charge students. Payments and billing are planned for a later
version and are not part of the current product.

### Which schools use Catlas right now?

The pilot covers the demo school and two faculties: Faculty of Engineering
(Mechanical Engineering, Material Engineering) and Faculty of CIESA
(Mechatronics Engineering, Computer Engineering). More schools and departments
come later. Check the sign-up school list for what is available to you.

### Are there emojis or usernames on Catlas?

No. Catlas does not use emojis and does not collect or use usernames. You sign
in with your email address and password.

## Account and sign-up

### How do I create a student account?

Open the sign-up page and enter surname, first name, phone number, school,
faculty, department, level, email address and password. JAMB registration number
and matric number are optional for freshers. Accept the consent line that links
to the privacy policy and terms of service, then verify your email. Catlas does
not use usernames.

### I did not get the verification email. What should I do?

Wait a moment and check spam or promotions. Make sure the email address is
correct. You can request the code again from the verify-email page. If it still
does not arrive, send feedback or report a problem and mention your school; do
not share passwords or codes in chat. The email may contain both a 6 to 10 digit
code and a one-click link.

### The verification link or code did not work. What now?

Opening the link fills the code on the verify-email page and verifies
automatically. You can also type the code digits yourself; the form verifies as
soon as the last digit is filled or a full code is pasted. If the code expired
or was already used, request a new one. Rate limits may apply.

### Why am I on the enrollment status page?

Your sign-up details did not match your school's uploaded student list yet, or
your school declined the signup. Email verification only confirms your email
address. The School dashboard reviews pending signups. Pending and declined
students see the enrollment status page with a status check and sign-out, and
cannot enter the student app. Wait for your school to review, or send feedback
to your school if you think your details are wrong.

### What are JAMB and matric numbers used for?

They help your School match your signup to the uploaded student list so you can
be accepted automatically. They are optional for freshers, identify enrollment
and are not login names. Do not share them in chat.

### I entered the wrong level, department or school. Can I change it?

Your level is self-declared. If your level is wrong, send feedback from
Settings. It reaches the founder dashboard and the founder can correct your
level, with an audit entry written. School and department are shown on your
Account page but are not editable there; use Feedback to ask your school to help
with a wrong department or school. Do not ask Catline to change your account;
Catline cannot access accounts.

### Why does Catlas not use a username?

Catlas uses email address and password for sign-in. There are no usernames in
sign-up, login, account details or user records.

### How is my personal data handled?

Catlas collects only what it needs. Phone numbers and matric numbers are
personal data. Every dashboard access to student lists is audit logged. The
founder sees only school-level counts, except on a feedback item for correcting
a declared level. Catlas never sends personal data to the AI assistant. Chats
stay on your device in browser storage. The privacy policy and terms of service
are at `/privacy-policy` and `/terms-of-service`, and in Settings.

### Can I delete my account?

Yes. Go to Settings, then Account, then Delete account. Type "delete account"
and tick all three confirmation checkboxes. No password re-entry is needed. Your
account and personal data are deleted immediately with no waiting period. This
cannot be undone.

## Login and passwords

### How do I sign in?

Use the student login at `/login` with your verified email address and password.
Dashboard roles (Founder, School, Faculty, HOD, class governor) use the admin
login at `/meh/login`. The admin login rejects student accounts and points them
to `/login`.

### I forgot my password. What do I do?

Open `/forgot-password`, enter your email address and check your email for a
recovery code and link. The page always shows the same generic confirmation, so
it never reveals whether an account exists. Opening the link verifies the
recovery code automatically and asks for a new password. Rate limits show a
clear cooldown message.

### What are the password rules?

Use 6 to 8 characters, including an uppercase letter, a number and one of these
symbols: `#`, `$`, `%`, `&`, `*`, `!`. The same rule applies when creating an
account, changing a password and resetting a password. Admin temporary passwords
follow the same rule.

### I was given a temporary password. How do I use it?

Dashboard accounts created by a parent role get a one-time temporary password
shown once. Sign in with it, then change it at `/change-password` before
continuing. The temporary password is never stored or logged in plain text. You
can request a password reset email from your account page and choose a new
password without your old one if you lose it.

### How do I change my password?

Signed-in users can change their password from Account or the admin account
password page. Enter your current password and a new password that follows the
password rule. The change clears `must_change_password` and writes an audit
entry.

### Why did my reset fail or show a cooldown?

Password reset and change routes are rate limited to protect accounts. Wait for
the cooldown to finish and try again. If the password service is unavailable,
try later. Do not share passwords or reset codes in chat.

## Guest access

### Do I need an account to use Catlas?

Not always. The public guest page at `/guest` lets anyone search and view
locations that the school marked visitor-accessible. Guests cannot see offices,
classes, events, announcements, class updates, assignments or student
information.

### Why does guest access show no places?

Your school has not marked any locations visitor-accessible yet. A school
manages the visitor-access flag when adding or editing locations in the School
dashboard. If you think a place should be visible to visitors, report the issue
to the school.

### How do I get full access?

Create a student account and verify your email. If your school requires
enrollment review, your account is reviewed before you can enter the student
app. Staff accounts are created by the parent role in the dashboard hierarchy.

## Finding places and maps

### How do I find a building or office?

Use the search box. Search has filter chips for general categories such as most
bookmarked, mini mart and building types. For a misspelled query, search shows
similar results (fuzzy matching). If nothing is close, it shows not found. Open
a result to see the location card with photo, building name, offices and classes
inside, and a description.

### What is the difference between Search and Near me?

Search finds places by name, category or keyword. Near me uses your device
location and school-provided building coordinates to show nearby campus
buildings ordered by distance. Near me asks for location permission when needed
and explains when location is denied or unavailable.

### Why does the home location label show coordinates and a distance?

After you grant location permission, the home page shows your device coordinates
and the distance to the nearest school-mapped building, with the school name in
the label. It does not display the school name as if it were your location. If
permission is denied or location is unavailable, it explains that instead.

### The map is blank, slow or using too much data. What can I do?

Catlas loads the map only on the navigate page, or after a tap in low data mode.
Turn on Low data mode in Settings to load small images or none until tapped,
turn off animations and avoid prefetching. Use Wi-Fi if possible. The map shows
one pin per coordinate, with buildings taking precedence when a building and
place share coordinates. If the map still fails, report a problem.

### The map or route has the wrong location.

Use Report a problem, choose wrong location and add a note. Reports go to your
School dashboard. The founder can see reports across all schools. Building
names, photos and details come from the school, not from Catlas guesses.

### Location permission was denied. Can I still navigate?

Yes. The app does not block you. It shows the destination pin, building details
and a short message on how to turn location on. Use the "Where are you now?"
picker to choose a nearby building as your start, then the app draws the route
from it. Without live position there is no live trail and no arrival detection.

### The app says "GPS signal is weak" or I am indoors.

Catlas keeps the last good position, shows a small "GPS signal is weak" notice
and does not trigger re-routing. Move to an open area if you can. Once you reach
the building entrance, the trail ends and the app offers the building's indoor
directory (floors, offices and rooms).

### I left the route and nothing happened.

You count as off the trail only when you are farther than 30 m from the trail
(or twice your reported GPS accuracy, whichever is larger) for at least 5
seconds. Then the app shows "Readjusting and redirecting trail" and draws a new
route. It waits at least 20 seconds before another automatic re-route. After 5
automatic re-routes in one trip, it stops and shows a Re-route button.

### How do I know I have arrived?

Within 20 m of the destination or building entrance, the app shows
"Congratulations, you have reached your final destination." with the happy cat
animation.

### The route failed to load or there is no trail.

If routing fails or the route quota is used up, Catlas shows the straight-line
distance and a compass direction to the destination, plus building details and a
short message. There is no trail in that case. Total route requests are kept low
and route responses are never cached.

### Can I navigate from my current location outside campus?

Routes currently start inside the campus area. Starting a route outside the
campus boundary and leading to a campus destination such as a school gate is a
planned future version. For now, pick a nearby building as your start with
"Where are you now?".

### Does the indoor map show floor plans?

The current indoor feature is a directory: building, then floor, then offices
and rooms with a photo, description and how to reach them from the entrance.
Floor-plan images with pinned rooms are a later phase. The owner maps interiors
by hand.

### Does Catlas work offline?

When you search a location, Catlas saves its own data for that place on your
device (name, coordinates, photo, building details and indoor details). If the
network drops, it shows the saved information and keeps guiding with your
phone's GPS using the saved coordinates for distance and direction. Map tiles
and routing responses are not cached. Fully offline turn-by-turn routes need
Catlas's own campus path data, which is a later phase.

## Classroom, classes and assignments

### Where do I see my classes?

Open the Classroom area. Classes show time, venue and course and are scoped to
your department and level. Class governors post classes one at a time because
lessons can be impromptu; there is no recurring timetable.

### A class was cancelled or moved. How will I know?

Your class governor can mark a class as cancelled or moved (new time or venue).
You get an in-app notification, and the classroom list shows a cancelled or
moved badge with the old details. Cancelled classes are left out of upcoming
reminders.

### Where are my assignments?

Assignments appear in the classroom area and on the assignments page. Each has a
course, title, deadline, notes and a submission mode. In-school assignments link
to a campus building or location; online assignments give details such as a
Google Classroom link, class code or instructions.

### Why does an assignment show no class location or link?

The class governor may have chosen the other submission mode. In-school
assignments link to a campus building or location; online assignments include
the submission details. If something is missing or wrong, use Report a problem
or contact your class governor through your department.

### Why do I not get email reminders?

Notifications and reminders are in-app only for now. Email notifications and
deadline reminders are deferred future work. Open the notifications page or the
classroom area to check updates.

### Why can I not post a class update or announcement?

Only class governors post class updates and assignments, and only for their own
department and level. HODs, Faculty and School can view but not post them. HODs,
Faculty and School post announcements and events for their own scope; the
founder sends platform notices only. Class governors cannot post announcements
or events. If you think you need access, ask your HOD or the account that
created your account.

### The Next class card says I have no class but I do.

The Next class card shows the soonest upcoming class that a class governor has
posted for your department and level. If no class is posted, it shows the calm
cat empty state. Check that your department and level in your profile are
correct; if your level is wrong, send feedback from Settings.

## Notifications and settings

### How do notifications work?

The in-app feed combines new and updated announcements, events, class updates
and assignments with upcoming reminders: events and assignments 7 days ahead,
classes 24 hours ahead. They are ordered newest first. They are scoped to your
school, faculty, department and level. You can mark one or all as read. The
header unread badge updates as soon as you open, mark read or clear a
notification. Visiting the notifications page does not clear the badge.

### I cleared notifications but they came back.

Clearing notifications hides the current feed for you without marking items
read. New or edited content appears later, which is expected. If you want to
keep the badge state, mark items read instead.

### How do I turn on low data mode?

Open Settings and enable the low data mode toggle. Catlas also suggests it when
your connection is slow. In low data mode images are small or load only when
tapped, animations are off, the map loads only after a tap and prefetching is
avoided.

### How do I change the theme?

Use the header theme toggle to switch between Light (Sepia) and Dark (Midnight),
or open the Theme page from Settings. The choice is saved on your device.

### How do I edit my name or profile photo?

Open Settings, then Account. You can upload a profile photo and edit your
surname and first name in case of a mistake. School and department are shown but
not editable there. Use feedback for other account corrections.

### How do I sign out?

Use Sign out in Settings or on the Account page. Signing out revokes your
session.

## Feedback, reports and support

### What is the difference between Feedback and Report a problem?

Feedback sends a message to your school's HOD, Faculty and School dashboards and
the founder dashboard. It is for account issues such as a wrong level,
suggestions or contacting your school. Report a problem is for place and map
issues: wrong location, wrong photo, wrong office or room details, app bug or
other. It is available on location cards and in the help centre and goes to your
School dashboard.

### I found wrong building details, photo or office list. How do I report it?

Open the location card and tap Report a problem, or use the help centre. Choose
the place and the type (wrong location, wrong photo, wrong office or room
details, app bug or other) and add an optional note. If the issue is not about a
place, choose app bug or other.

### How do I report an app bug?

Use Report a problem and choose app bug, or use Feedback. Include what you were
doing, what you expected to see, and what happened. Do not include passwords,
codes or other secret details.

### The report says it went to my school. Can the founder see it?

Report a problem items go to the School dashboard of your school. The founder
can see reports across all schools, and can see app-bug reports. Feedback goes
to the HOD, Faculty, School and founder dashboards.

### What is the difference between the Customer service and General assistant agents?

Catline has two agents, chosen from the Agents menu in the sidebar. Customer
service answers questions about Catlas from the curated Catlas knowledge base.
General assistant answers any other question on any topic using general
knowledge. Both agents are labelled as AI, have no access to accounts or student
records, and keep chats on your device.

### Can Catline fix my account or look up my record?

No. Catline has no access to student data, accounts or any action and never
changes anything. Customer service answers only from the Catlas knowledge base,
and General assistant cannot look up records either. For account or record
issues, use Feedback or contact your school. Never share your password or
verification code with anyone, including the assistant.

### Can I use voice or attach a picture, file or video in Catline?

Yes. Tap the mic button in the chat box to speak your question where your
browser supports voice input. The words appear in the message box so you can
edit them before sending. Tap the plus button and choose Pictures, Files or
Videos to attach something. Pictures, files and videos stay on your device and
Catline cannot open or read them yet, so type your question as usual. Do not
include personal details in voice or typed messages. Known details are removed
before sending, and never share passwords, codes or ID numbers.

### Catline gave me an answer that looks wrong or unrelated. What should I do?

Tell Catline it did not help and try rephrasing with the page and feature name.
If Customer service still cannot help, use Report a problem or Feedback.
Customer service answers only from the Catlas knowledge base and does not browse
the web. General assistant answers other topics using general knowledge, so
check important facts yourself.

## Other questions

### How do class governors, HODs, Faculty and School accounts get created?

Dashboard accounts follow a strict hierarchy: the Founder creates School
accounts, School creates Faculty accounts, Faculty creates HOD accounts and HOD
creates class governor accounts. Each creator enters the details and scope in
their dashboard. The account gets a one-time temporary password shown once and
must change it at first login. Students self sign-up. There are no shared school
passwords.

### Why are uploads blocked for my school?

The School sets a session end date per school. After that date, uploads of
events, classes, assignments and announcements are blocked for that school until
the new session starts. Ask your School admin about the session dates.

### What happens to my level when a new session starts?

On the School's new-session start date, a scheduled job moves every student up
one level (100 to 200, and so on). Class governors rise with their class and are
not reassigned. The job is safe to run twice. If your level looks wrong after
rollover, send feedback from Settings.

### How does graduation work for accounts?

When the session ends, students at their department's final level are listed in
a graduation recommendation. The School reviews and must approve it; nothing is
deleted without approval. After approval, accounts are deactivated at once and
permanently purged after a 7-day recovery window. If not approved, accounts stay
active for 30 days and the recommendation is raised again. Carry-over students
are never auto-deleted and the School can remove names before approving.
Graduation decisions belong to the School, not to Catline.

### I joined the waitlist twice. What happens?

If someone who has already registered submits the waitlist form again, the form
tells them they have already registered. Waitlist fields are name, school,
faculty, department, level and email, with a required consent checkbox. At
launch the owner turns waitlist entries into accounts.

### How do I unsubscribe from the newsletter?

Use the unsubscribe link in any newsletter email. Newsletter signup uses double
opt-in: a confirmation email is sent and your address is added only after you
click the link.

### Does Catlas have attendance, payments or a like button?

No. Catlas has no attendance tracking, no payments or billing yet, no usernames
and no like button on location cards. "Most bookmarked" places are ranked by
bookmark count. Payments and billing are planned for a later version.

### Where are the privacy policy and terms of service?

They are at `/privacy-policy` and `/terms-of-service`, and in Settings at
`/settings/privacy-policy` and `/settings/terms-of-service`.

### Can I use Catlas on a slow connection or with limited data?

Yes. Catlas is designed to stay usable on slow 3G. Turn on Low data mode in
Settings, or accept the suggestion when your connection is slow. Searched
location details are saved on your device for offline reference. The map is
loaded only on the navigate page or after a tap in low data mode.
