# Auth Email Setup (Supabase Hook + EmailJS)

How verification, password-reset and newsletter emails are sent, the local
template file, and the settings that keep them in the primary inbox instead of
spam.

## How the flow works

1. Supabase Auth calls the Send Email Hook at
   `https://<your-site>/api/auth/email-hook` for `signup` and `recovery`.
2. The route verifies the webhook signature with `SEND_EMAIL_HOOK_SECRET`, reads
   `user.email`, `email_data.token`, `email_data.token_hash` and
   `email_data.email_action_type`, then sends one EmailJS template with:
   - `to_email`
   - `code` (6 to 10 digit code)
   - `verify_link` (a link to `/verify-email` or `/reset-password` carrying
     `email`, `code` and, when Supabase provides it, `token_hash`)
3. Opening the link verifies automatically through Supabase
   `verifyOtp({ token_hash, type })` when `token_hash` is present, or through
   `verifyOtp({ email, token, type })` as a fallback. The student can always
   type the code on the page instead.

The route returns 200 to Supabase only after EmailJS accepts the request. Any
non-2xx response makes Supabase treat the auth action as failed, so the page
shows an error and no email is delivered. The route logs only the action,
EmailJS status and a redacted short detail; it never logs the email address.

## EmailJS configuration

Set these server-only variables in `apps/web/.env` and on the hosting project:

```text
EMAILJS_SERVICE_ID=
EMAILJS_TEMPLATE_ID=
EMAILJS_NEWSLETTER_TEMPLATE_ID=
EMAILJS_PUBLIC_KEY=
EMAILJS_PRIVATE_KEY=
SITE_URL=https://your-production-domain
SEND_EMAIL_HOOK_SECRET=v1,whsec_...
```

- In EmailJS, open **Account > Security** and enable server-side sending
  (non-browser applications). The private key is required; without this the API
  returns `403 Missing or invalid Private Key provided`.
- Use one transactional template for both verification and password reset. The
  template variables are `{{to_email}}`, `{{code}}` and `{{verify_link}}`.
- Paste the local HTML template from
  `apps/web/email-templates/catlas-auth-email.html` into the EmailJS template
  Content field. That folder is ignored by git, so the template is never
  committed. Recommended subject: `Your Catlas verification code`. Recommended
  preheader: `Use your one-time code or secure link to continue in Catlas.`
- Set `SITE_URL` to the deployed HTTPS origin. Local development falls back to
  the request origin when it is empty.

## Newsletter template

Newsletter emails use a separate EmailJS template selected by
`EMAILJS_NEWSLETTER_TEMPLATE_ID` and the same service, public key and private
key. It is used for double opt-in confirmations from `POST /api/newsletter` and
for founder sends to confirmed subscribers. Template variables:

- `to_email`
- `email_title`
- `email_subject`
- `email_preview`
- `email_body`
- `action_link` (confirmation or unsubscribe URL)
- `action_label`
- `footer_text`
- `cover_image_url` (optional founder-uploaded Cloudinary cover)

Confirmation links open `/api/newsletter/confirm?token=...` and unsubscribe
links in every newsletter open `/api/newsletter/unsubscribe?token=...`; both
redirect to `/newsletter/confirmed` or `/newsletter/unsubscribed` result pages.
Custom sender-domain, SPF, DKIM and DMARC work is deferred; use the EmailJS
account's sender settings for now.

## Supabase configuration

- Enable the Send Email Hook under **Authentication > Hooks > Send Email** and
  point it at `https://<your-site>/api/auth/email-hook` with the same secret as
  `SEND_EMAIL_HOOK_SECRET`.
- Add both production and local URLs to **Authentication > URL Configuration**
  redirect allowlist, including `/reset-password` and `/verify-email` (for
  example `https://your-production-domain/reset-password` and
  `http://localhost:3000/reset-password`).
- If the hook fails, Supabase surfaces a server error on password reset or
  sign-up. Retry after fixing the EmailJS or hook settings.

## Primary inbox placement (not spam)

- Send from a custom domain you control, for example
  `Catlas <no-reply@your-domain>`. Free personal Gmail/Yahoo sender addresses
  are much more likely to land in spam.
- Add DNS records for that domain: SPF (include your EmailJS/provider sending
  domain), DKIM (the selector keys EmailJS or your mail provider gives you) and
  a DMARC record starting at `p=none`, then tighten to `p=quarantine` after
  checking reports. Verify all three pass in Gmail **Show original**.
- Keep the From domain, Reply-To and the links in the email on the same domain
  as `SITE_URL`; avoid link shorteners and URL redirectors.
- Use plain, specific transactional copy, a clear subject without ALL CAPS,
  exclamation marks, "urgent", "free", "winner" or fake reply prompts. The
  template above already follows this.
- Send only transactional auth mail from this template. Keep marketing or
  newsletter mail on a separate stream/domain so complaints do not hurt auth
  deliverability.
- Warm up a new sending domain slowly and test with a few real inboxes before
  launch. Use a seed test (for example mail-tester) to check SPF, DKIM, DMARC
  and spam score. If a test email lands in spam, mark it "Not spam" only for
  that test mailbox after the DNS records are fixed.
- Check the Supabase Auth rate limits and EmailJS quota so bursts do not get
  throttled or flagged. Never send repeated retries in a tight loop.
- In Gmail/Outlook, verify the message is in the inbox and not under Promotions
  or Updates. Transactional auth with a clear code/button normally lands in
  Primary once authentication records pass.

## Troubleshooting "Continue in Catlas" failures

1. Open the email link and check the address bar: it should contain
   `/verify-email` (or `/reset-password`) with `email`, `code` and `token_hash`.
2. Confirm the link opens on the same `SITE_URL` origin as the app and that the
   page is not blocked by a network or preview deployment URL mismatch.
3. If the link is expired or already used, enter the email and 6 to 10 digit
   code manually, or tap **Send a new code** / request another reset.
4. Check hosting logs for `EmailJS auth email failed`. `403` means the private
   key or server-side sending setting is wrong; `4xx` means a template, service
   or parameter mismatch; `network_error` means the server could not reach
   EmailJS.
5. Confirm Supabase's Send Email Hook is enabled and returning 200. A bad hook
   secret returns `401 INVALID_SIGNATURE` and Supabase will not deliver email.
6. Confirm `SITE_URL` is the production HTTPS origin, not localhost.

## Tests

- `apps/web/tests/email-hook-route.test.ts` covers the hook signature, EmailJS
  payload, `token_hash` link, recovery link and failure logging.
- `apps/web/tests/password-reset-client.test.ts` covers reset requests, 5xx
  failures and recovery token verification.
- `apps/web/tests/verify-email-form.test.tsx` and
  `apps/web/tests/password-reset-forms.test.tsx` cover automatic link
  verification and manual code fallback.
