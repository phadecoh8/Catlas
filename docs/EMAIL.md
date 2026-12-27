# Auth Email Setup (Supabase Hook + Sendliberty)

How verification, password-reset and newsletter emails are sent, the local
template logic, and the settings that keep them out of spam.

## How the flow works

1. Supabase Auth calls the Send Email Hook at
   `https://<your-site>/api/auth/email-hook` for `signup` and `recovery`.
2. The route verifies the webhook signature with `SEND_EMAIL_HOOK_SECRET`, reads
   `user.email`, `email_data.token`, `email_data.token_hash` and
   `email_data.email_action_type`, then sends one email via Sendliberty with:
   - `to` — the recipient email
   - `subject` — verification or password reset subject
   - `html` — HTML body with the code and one-click link
   - `text` — plain text fallback with the code and link
3. Opening the link verifies automatically through Supabase
   `verifyOtp({ token_hash, type })` when `token_hash` is present, or through
   `verifyOtp({ email, token, type })` as a fallback. The student can always
   type the code on the page instead.

The route returns 200 to Supabase only after Sendliberty accepts the request.
Any non-2xx response makes Supabase treat the auth action as failed, so the
page shows an error and no email is delivered. The route logs only the action,
Sendliberty status and a redacted short detail; it never logs the email address.

## Sendliberty configuration

Set these server-only variables in `apps/web/.env` and on the hosting project:

```text
SL_API_KEY=sl_live_...
SL_FROM_EMAIL=Catlas <you@gmail.com>
SITE_URL=https://your-production-domain
SEND_EMAIL_HOOK_SECRET=v1,whsec_...
```

- `SL_API_KEY` — your Sendliberty API key from the dashboard (API Keys tab).
- `SL_FROM_EMAIL` — the connected Gmail address you send from. You can use a
  display name format: `Catlas <you@gmail.com>`.
- `SEND_EMAIL_HOOK_SECRET` — the webhook secret Supabase uses to sign hook
  requests.

### Setup steps

1. Create an account at https://sendliberty.com/login.
2. Connect a Gmail or Google Workspace account in the Gmail Accounts tab.
3. Generate an API key in the API Keys tab and copy it immediately.
4. Add `SL_API_KEY` and `SL_FROM_EMAIL` to `apps/web/.env` (local only, never
   committed) and to your hosting environment variables.
5. Enable the Supabase Send Email Hook under **Authentication > Hooks > Send
   Email** and point it at `https://<your-site>/api/auth/email-hook` with the
   same secret as `SEND_EMAIL_HOOK_SECRET`.
6. Add both production and local URLs to **Authentication > URL Configuration**
   redirect allowlist, including `/reset-password` and `/verify-email`
   (for example `https://your-production-domain/reset-password` and
   `http://localhost:3000/reset-password`).
7. If the hook fails, Supabase surfaces a server error on password reset or
   sign-up. Retry after fixing the Sendliberty or hook settings.

## Newsletter template

Newsletter emails use Sendliberty with the same `SL_API_KEY` and
`SL_FROM_EMAIL`. The newsletter route builds an HTML email from the local
template in `apps/web/src/lib/newsletter/email.ts` and sends it via
`POST https://sendliberty.com/api/send`.

Confirmation links open `/api/newsletter/confirm?token=...` and unsubscribe
links in every newsletter open `/api/newsletter/unsubscribe?token=...`; both
redirect to `/newsletter/confirmed` or `/newsletter/unsubscribed` result pages.

## Primary inbox placement (not spam)

- Send from a custom domain you control if you have one, for example
  `Catlas <no-reply@your-domain>`. Free personal Gmail sender addresses are
  more likely to land in spam.
- If you use a Google Workspace custom domain, connect that account in
  Sendliberty — Google handles SPF, DKIM and DMARC for you automatically.
- Keep the From address, Reply-To and the links in the email on the same domain
  as `SITE_URL`; avoid link shorteners and URL redirectors.
- Use plain, specific transactional copy, a clear subject without ALL CAPS,
  exclamation marks, "urgent", "free", "winner" or fake reply prompts.
- Send only transactional auth mail from the auth hook. Keep newsletter mail on
  a separate stream so complaints do not hurt auth deliverability.
- Warm up a new sending account slowly and test with a few real inboxes before
  launch. If a test email lands in spam, mark it "Not spam" only for that
  test mailbox after any DNS records are fixed.
- Check Supabase Auth rate limits and Sendliberty daily limits so bursts do not
  get throttled. Never send repeated retries in a tight loop.

## Limits

Sendliberty Free tier:
- 200 emails/day (personal Gmail) or 1,000 emails/day (Google Workspace)
- 3,500 emails/month
- 30 API requests per minute
- 5 days of log retention

Sendliberty Pro (₦4,000/month):
- 500 emails/day (personal Gmail) or 2,000 emails/day (Google Workspace)
- Unlimited monthly sends
- 300 API requests per minute
- 90 days of log retention

## Tests

- `apps/web/tests/email-hook-route.test.ts` covers the hook signature, Sendliberty
  payload, `token_hash` link, recovery link and failure logging.
- `apps/web/tests/password-reset-client.test.ts` covers reset requests, 5xx
  failures and recovery token verification.
- `apps/web/tests/verify-email-form.test.tsx` and
  `apps/web/tests/password-reset-forms.test.tsx` cover automatic link
  verification and manual code fallback.
