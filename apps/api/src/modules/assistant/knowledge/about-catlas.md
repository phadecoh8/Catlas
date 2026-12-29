# About Catlas

Catlas is a campus navigation and student-life app for Nigerian higher
institutions. It helps students and visitors find their way around campus and
keeps students connected to the classes, assignments, announcements and events
that matter to their own department and level.

## Who Catlas is for

- Students at a participating school.
- Visitors who need to find visitor-accessible campus places.
- Campus staff with dashboard roles: Founder, School, Faculty, HOD and class
  governors.

The owner and founder is Fadero Joshua (phadecoh). The demo school is Federal
University of Oye, Ikole Campus. The pilot faculties are the Faculty of
Engineering (Mechanical Engineering, Material Engineering) and the Faculty of
CIESA (Mechatronics Engineering, Computer Engineering). More schools, faculties
and departments come later.

## What Catlas helps you do

- **Find places:** search a campus building, classroom, office or other place,
  see its photo, description, building details, opening hours and what is
  inside.
- **Navigate:** follow a live 2D walking map with a red trail, distance in
  kilometres, off-trail re-routing and an arrival message. Maps are 2D only and
  designed to work on phones with limited data.
- **Find nearby places:** use Near me to sort campus buildings by distance from
  your device, or browse the full campus map.
- **See class updates:** class governors post classes and mark them cancelled or
  moved, and students get in-app notifications and clear badges.
- **Track assignments:** class governors post assignments with course, title,
  deadline, notes and either an in-school submission place or online submission
  details.
- **Stay informed:** in-app announcements, events and reminders are scoped to
  your school, faculty, department and level.
- **Report problems:** flag a wrong location, wrong photo, wrong office or room
  details or an app bug from a location card or the help centre.
- **Use guest access:** visitors can use a public guest page to view places
  their school marked visitor-accessible without creating an account.

## What makes Catlas different

- Strict school, faculty, department and level scoping. A student only sees
  content for their own scope, and one school can never see another school's
  data.
- In-app notifications and reminders, with no email noise for now.
- Low data mode and offline place details saved on the device for searched
  locations.
- Calm, clear design with Light (Sepia) and Dark (Midnight) themes and cat
  illustrations.
- Privacy by design: no tracking cookies, no third-party analytics or ad
  scripts, no usernames and no emojis.
- Personal data is protected. The AI assistant is never given names, phone
  numbers, matric numbers, JAMB numbers or email addresses.

## Roles in one glance

| Role           | What they do                                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Founder        | Creates School accounts, adds faculties and departments during the demo, views waitlist, feedback, reports, audit log and newsletter subscribers |
| School         | Manages the school, enrollment review, accounts, session dates, campus places, reports, graduation approvals, announcements and events           |
| Faculty        | Manages their faculty's students, creates HOD accounts, adds faculty announcements and events                                                    |
| HOD            | Manages their department and levels 100 to 500, creates class governor accounts, adds department announcements and events                        |
| Class governor | Posts class updates and assignments for their own department and level                                                                           |
| Student        | Searches and navigates campus, follows classes and assignments, receives announcements and events                                                |

Every dashboard role has a personal login created by the role above it in the
hierarchy. Students sign up themselves with email and password. There are no
shared school passwords and no usernames.

## What is not available yet

- Catline graduation advice for the admin side.
- Routes that start outside the campus boundary.
- Email notifications, digests and password changed emails.
- Faculty dashboards adding and editing departments.
- Floor-plan indoor maps and fully offline turn-by-turn routes.
- Payments and billing.
- School contributions and expansion beyond the pilot.

## Catline

Catline is the Catlas AI assistant at `/catline`. The student page has two
agents: Customer service (answers questions about Catlas) and General assistant
(answers any other question). Graduation advice for the admin side is planned
for a future version.

Customer service answers only from this curated Catlas knowledge base, never
from the open web. General assistant can answer other questions using Gemini
general knowledge. Both agents have no access to student data, accounts or any
action and never change anything. The chat box has a mic button for voice input
where the browser supports it; speech becomes text in the message box before
sending. The plus button asks whether to attach Pictures, Files or Videos;
attachments stay on the device and Catline cannot read them yet. Known personal
details in messages are removed before a request is sent to Gemini. Chats stay
on the user's device in browser storage. Do not share personal details with it.
If Gemini is unavailable, Catline falls back to matching FAQ answers and says
so. If Catline cannot help, use Report a problem for place, map or app issues,
or Feedback to reach your school.
