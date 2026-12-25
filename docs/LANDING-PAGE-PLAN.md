# Landing Page Build Plan

The landing page is built first. It is the public face of Catlas and collects
the waitlist. The app comes after. Read `docs/PRODUCT.md` (Landing page) for the
behaviour and `docs/DESIGN.md` for the look.

## Before you start: owner inputs

You can start today without most of these. Use placeholders and swap them in
later.

| Input                                  | Needed for                                            | Can we start without it?                                                                                     |
| -------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Website designs (Figma or screenshots) | Layout                                                | Yes. Build from `docs/DESIGN.md`, then match the designs when they arrive                                    |
| Logo                                   | Header, footer, favicon                               | Supplied as `logo-light.png` and `logo-dark.png`; copied to `apps/web/public/`                               |
| Hero photo                             | Hero background                                       | Yes. Use a neutral placeholder                                                                               |
| Social media URLs                      | Footer icons                                          | Yes. Placeholder links are shown until the real URLs arrive                                                  |
| A domain name                          | A proper web address, and newsletter sender identity  | Yes. The waitlist and newsletter work without a custom domain; sender-domain/SPF/DKIM/DMARC work is deferred |
| Privacy policy text                    | The consent link on the waitlist and newsletter forms | Written; owner and legal review is still recommended before launch                                           |
| Review of the draft copy below         | All text                                              | Yes. Edit it afterwards                                                                                      |

## Blockers before the page goes public

1. The privacy policy and terms pages are live (owner/legal review still
   recommended).
2. The waitlist and newsletter forms work end to end, and the consent checkboxes
   are required.
3. Social links are filled in (or the icons are hidden).
4. Newsletter: set `EMAILJS_NEWSLETTER_TEMPLATE_ID` with the landing template
   variables. Custom-domain, SPF, DKIM and DMARC sender work is deferred.
5. CI is green, and no secrets or real personal data are in the repository.

## What gets built

**Frontend (`apps/web/`)**

- App files: `src/app/layout.tsx`, `globals.css`, `not-found.tsx`, `error.tsx`,
  `loading.tsx`, `robots.ts`, `sitemap.ts`
- Marketing pages: `src/app/(marketing)/` with `layout.tsx`, `page.tsx`, `join`
  (the waitlist page), `privacy-policy`, `terms-of-service`, `feedback`,
  `newsletter/confirmed` and `newsletter/unsubscribed` (the legal pages render
  the shared privacy policy and terms content; confirmation and unsubscribe
  actions redirect to the newsletter result pages)
- Components: everything in `src/components/landing/`, including
  `landing-page.tsx`, `waitlist-form.tsx`, `scroll-link.tsx` and the blurred
  launch countdown in `hero-countdown.tsx`; the cats in `src/components/cats/`;
  `layout/logo.tsx`; `layout/theme-toggle.tsx`; and the shadcn/ui pieces
  `accordion`, `button`, `card`, `checkbox`, `dialog`, `input`, `label`,
  `select`, `toast`
- Content: `src/content/landing-copy.ts` and `faq.ts`
- Helpers: `src/lib/api-client.ts`, `validation.ts`, `constants.ts`, `utils.ts`
- Styles and assets: `src/styles/tokens.css`, `public/logo-light.png`,
  `public/logo-dark.png` (the supplied product logo variants; the light variant
  is the favicon), `public/og-image.png`, `public/images/hero-background.jpg`
- Tests: `tests/landing-page.test.tsx`, `waitlist-form.test.tsx`,
  `newsletter-form.test.tsx`

**Demo map data (illustrative, not real map tiles):** the landing route
animation traces the mapped roads around FUOYE Ikole Campus from OpenStreetMap
(ways `387204844` and `387204865`), ending at the owner-pinned point
7.806024834425393, 5.4949744688978335; the drawn walk is about 814 m ("10 min
walk" in the hero card). The building and area labels (Faculty of Engineering,
Faculty of Agriculture, Campus Green, and so on) are placeholders until the
owner supplies the real building names and photos.

**Backend slice (`apps/api/`):** the Express API is deferred until it is set up;
the landing waitlist and newsletter are served by Next.js route handlers backed
by Supabase. The planned Express newsletter module and email helpers remain
unwired. The landing newsletter uses `apps/web/src/app/api/newsletter/route.ts`,
`confirm/route.ts`, `unsubscribe/route.ts`, `apps/web/src/lib/newsletter/` and
`EMAILJS_NEWSLETTER_TEMPLATE_ID`.

Waitlist entries are stored in a separate Supabase project. The landing page
posts to `apps/web/src/app/api/waitlist/route.ts`; the founder dashboard reads
them through a founder-authenticated route. Newsletter subscribers are stored in
Supabase `newsletter_subscribers`, and the founder sends newsletters from the
Founder dashboard to confirmed subscribers.

## Build order

1. **Repository.** Create the public GitHub repository, add the docs and root
   files (`package.json`, `pnpm-workspace.yaml`, `.gitignore`, `.prettierrc`,
   `.prettierignore`). In GitHub settings: protect `main`, turn on secret
   scanning with push protection, Dependabot alerts, code scanning and private
   vulnerability reporting. Done when `main` cannot be pushed to directly.
2. **CI first.** Add `.github/workflows/ci.yml`, `security.yml`,
   `dependabot.yml`, `CODEOWNERS` (start with `* @phadecoh8`) and the pull
   request template. Done when a test pull request runs lint, tests, build,
   Gitleaks and the dependency audit.
3. **Frontend scaffold.** Next.js (App Router, strict TypeScript), Tailwind,
   shadcn/ui, lucide-react, Motion, ESLint with Stylistic rules, Vitest. Add the
   licensed Ancola and SFT Schrifted Sans font files as `.woff2` with their
   licence text, declared with `@font-face` at the top of `tokens.css`. Write
   `tokens.css` and `globals.css`. Done when a blank page shows the right fonts
   and colours, in light and dark mode.
4. **Sections, mobile first.** Build the header, map-centered hero, how it
   works, product details, FAQ, newsletter and footer from `src/content/`. Use
   the supplied logo. Add `not-found.tsx` with the crying cat. Done when every
   section works on a 390 px screen and on desktop.
5. **Cats and the map animation.** Make the crying, happy and calm cat SVG
   components and the looping map animation (an SVG animated with Motion; static
   when reduced motion is on or low data mode is set). Done when the animation
   loops smoothly and does not load a map library or map tiles.
6. **Landing form routes.** Wire the waitlist and newsletter to Next.js route
   handlers backed by Supabase. Validate every input with Zod. Newsletter:
   double opt-in with a confirmation email through EmailJS, an unsubscribe link
   in every email, and pending signups deleted after 7 days.
7. **Connect the waitlist.** The dialog posts to the Next.js route, which
   validates required consent, a honeypot field and minimum fill time before
   saving to Supabase. It reports duplicate registrations and shows a plain
   success message ("You are on the list").
8. **Quality pass.** Page title, description, Open Graph and Twitter tags,
   favicon, social preview image, `robots` and `sitemap`. Accessibility: one
   `h1`, alt text, visible focus, skip link, keyboard use of the dialog and
   accordion. Performance on a mid-range phone: Lighthouse performance 90 or
   more and largest contentful paint under 2.5 seconds.
9. **Tests.** The tests listed above. Add a test that bots are rejected (filled
   honeypot), that duplicates get "already registered", and that unconfirmed
   newsletter signups are not mailed again.
10. **Deploy.** Create a Supabase project for the waitlist and run
    `apps/web/supabase/schema.sql`. Deploy `web` (root `apps/web`) with the
    `apps/web/.env.example` values. The Express `api` deployment waits for the
    API build. Add the newsletter EmailJS template ID when ready. Smoke test
    with fake data. Share the link only when the blockers above are cleared.

## Environment variables for this phase

- **api (`apps/api`):** `PORT`, `RESEND_API_KEY`, `FRONTEND_URL` (Express is
  deferred; not active for the landing page)
- **web (`apps/web`):** `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
  `FOUNDER_EMAIL`, and the EmailJS variables (`EMAILJS_SERVICE_ID`,
  `EMAILJS_TEMPLATE_ID`, `EMAILJS_NEWSLETTER_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`,
  `EMAILJS_PRIVATE_KEY`, `SEND_EMAIL_HOOK_SECRET`) plus `SITE_URL` once auth and
  newsletter emails are configured (legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
  `SUPABASE_SERVICE_ROLE_KEY` are supported as fallbacks).

## Definition of done

- All sections match the design on mobile and desktop
- Waitlist works end to end with Supabase storage
- Legal pages match the shared privacy policy and terms content; owner/legal
  review is recommended before launch
- No tracking cookies, no third-party analytics or ad scripts, system fonts
- Lint, tests, build and security checks pass in CI
- No emojis, no secrets, no real personal data in the repository
- Lighthouse and accessibility targets met
- `CHANGELOG.md` updated

## Draft copy (review before use)

Items marked (confirm) are public statements you must be happy to make.

**Hero**

- Headline: Know where to go. Get there with Catlas.
- Sentence: Find campus places, see what is inside each building, and follow a
  clear walking route to your destination.
- Button: Join the waitlist

**Animation caption:** Pick a place. Follow the red trail. Arrive.

**How it works**

1. Search: Type a building, office or lab. Misspelled it? Catlas still finds it.
2. Navigate: See where you are, the red trail and the distance as you walk.
3. Arrive: Get a clear message when you reach your destination, and see what is
   inside.

**About**

- Who it is for: Students finding lecture halls and offices on campus.
- How it is used: Search a place, open its card and tap Take me there. Class
  governors post classes and assignment deadlines for your department and level.
- How it helps: Less time lost on campus, fewer missed classes, and one place
  for building details, class changes and deadlines.

**Footer description:** Catlas helps you find your way around campus.

**FAQ** Rendered on the landing page from `src/content/faq.ts`, still pending
the owner's review. Items 5 and 6 below are marked "(confirm)" until the owner
confirms them.

1. **What is Catlas?** Catlas is a campus navigation app. It shows you a place,
   what is inside it, and the walking route to get there.
2. **Who can use it?** Students of schools that join Catlas.
3. **Do I need an account?** Yes. Students create an account with their school
   email address.
4. **Does it work without internet?** If your network drops, Catlas keeps
   guiding you with your phone's GPS, using the details it saved for that place.
   Full offline maps are not available yet.
5. **Which schools can use it?** We are starting with a demo at one university,
   in the Faculty of Engineering and the Faculty of CIESA. More schools will
   follow. (confirm)
6. **How much does it cost?** Catlas is billed to schools, not to individual
   students. (confirm)
7. **What if a place or a detail is wrong?** Use the Report a problem button on
   any place. It goes to your school.
8. **What happens to my data?** We collect only what we need, and you can delete
   your account at any time from Settings. Your data is then removed
   immediately. Our privacy policy has the details.
9. **How do I join?** Join the waitlist. We will email you when your school is
   ready.

The same FAQ seeds `apps/api/src/modules/assistant/knowledge/faq.md` later.
