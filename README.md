# V1 Spotting

The website and application platform for **V1 Spotting** — an aviation spotting
and photography community.

Instagram: [@v1_spotting](https://www.instagram.com/v1_spotting/)

A visitor arrives from Instagram, meets the brand, sees the latest aviation
content, and applies to join. An administrator signs in to a private console,
reviews applications, and every decision is recorded. Instagram content
mirrors itself automatically every 24 hours through Meta's official API.

---

## Contents

1. [Stack](#stack)
2. [Quick start](#quick-start)
3. [Supabase setup](#supabase-setup)
4. [Creating the first administrator](#creating-the-first-administrator)
5. [Instagram integration](#instagram-integration)
6. [Transactional email](#transactional-email)
7. [Scheduled jobs](#scheduled-jobs)
8. [Deployment](#deployment)
9. [Security model](#security-model)
10. [Testing](#testing)
11. [Project structure](#project-structure)
12. [Design system](#design-system)
13. [Replacing the logo](#replacing-the-logo)

---

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, React 19, Turbopack) |
| Language | TypeScript, `strict` + `noUncheckedIndexedAccess` |
| Styling | Tailwind CSS v4 (CSS-first theme, no config file) |
| Components | Vendored shadcn/ui-style primitives on Radix |
| Database | Supabase Postgres with Row Level Security |
| Auth | Supabase Auth (HttpOnly cookie sessions) |
| Storage | Supabase Storage (cached Instagram media) |
| Validation | Zod 4 — the same schemas run on client and server |
| Content | Instagram Graph API (official; no scraping) |

---

## Quick start

```bash
npm install
cp .env.example .env.local     # then fill it in — see the comments in the file
npm run dev
```

Open <http://localhost:3000>.

**The site runs before anything is configured.** With an empty `.env.local` the
public pages render, the Instagram section shows a designed empty state, and the
admin dashboard tells you exactly which environment variables are missing. Only
the parts that genuinely need a credential are unavailable.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run verify` | typecheck + lint + build — run this before pushing |

---

## Supabase setup

### 1. Create the project

Create a project at <https://supabase.com/dashboard>, then copy the three values
from **Project Settings → API** into `.env.local` (see `.env.example`).

### 2. Run the migrations

Either with the CLI:

```bash
npm install -g supabase
supabase link --project-ref <your-project-ref>
supabase db push
```

…or by pasting each file from `supabase/migrations/` into the SQL editor **in
filename order**:

| Migration | Contents |
| --- | --- |
| `…0001_init_schema.sql` | Enums, the first 9 tables, indexes, constraints, triggers; enables RLS and revokes the default grants |
| `…0002_functions.sql` | Authorization helpers, reference allocation, rate limiting, audit, and every privileged RPC |
| `…0003_rls.sql` | The Row Level Security policies |
| `…0004_seed_settings.sql` | Default operational settings |
| `…0005_storage.sql` | The `instagram-media` bucket and its policies |
| `…0006_admin_bootstrap.sql` | Administrator provisioning and management functions |
| `…0007_security_hardening.sql` | Security-review follow-ups |
| `…0008_service_role_grants.sql` | Explicit `service_role` table privileges |
| `…0009_email_and_maintenance.sql` | The `email_deliveries` queue and its RPCs, plus the retention functions the earlier migrations left out |

### 3. Turn off public sign-ups

**Authentication → Sign In / Providers → Email → disable "Allow new users to
sign up".**

This is defence in depth rather than the control itself: a Supabase user with no
row in `admin_profiles` already has zero privileges. Disabling sign-ups simply
removes the ability to create accounts you did not intend.

> **Why 0008 exists.** Supabase grants `service_role` table privileges by
> default, and the earlier migrations relied on that. Relying on a platform
> default for something the app cannot run without is a latent failure — and it
> fails confusingly: sign-in reports *"not an administrator"* because the
> `admin_profiles` lookup silently returns nothing. 0008 makes the grants
> explicit so the schema is self-contained.

### Schema

```
admin_profiles              one row per administrator; its existence IS the grant
applications                membership applications
application_notes           internal reviewer notes (never applicant-visible)
application_status_history  append-only record of every transition
instagram_posts             mirror of @v1_spotting media
instagram_sync_logs         one row per sync attempt
system_settings             operational switches (never credentials)
audit_logs                  append-only administrative audit trail
rate_limits                 fixed-window counters, keyed by salted hash
email_deliveries            outbound transactional mail; never holds credentials
```

Every table uses UUID primary keys, `created_at` / `updated_at` timestamps
maintained by a trigger, explicit `ON DELETE` rules on every foreign key, and
CHECK constraints mirroring the Zod schemas.

---

## Creating the first administrator

Administrator access is granted by the **existence of a row in
`admin_profiles`**. There is deliberately no trigger that creates one on
sign-up, and no self-service registration anywhere in the application.

**Step 1 — create the auth user.**
Supabase Dashboard → **Authentication → Users → Add user**. Set an email and a
strong password, and tick *Auto Confirm User*.

**Step 2 — grant administrator access.**
SQL editor:

```sql
select public.promote_to_admin('you@example.com', 'super_admin', 'Your Name');
```

Sign in at `/admin/login`.

Afterwards, a super admin can promote, demote and suspend other administrators
from **Admin → Settings**. To do it in SQL:

```sql
select public.promote_to_admin('reviewer@example.com', 'admin');
select public.revoke_admin('former-reviewer@example.com');  -- deactivates
```

A super admin cannot demote or deactivate themselves — the database refuses it —
so the last super admin can never lock everyone out.

---

## Instagram integration

This uses the **official Instagram Graph API**. There is no HTML scraping, no
headless browser, and no unofficial third-party service anywhere in the
codebase — those approaches break Meta's terms and stop working without notice.

### What you need

1. **A professional account.** `@v1_spotting` must be a Business or Creator
   account: Instagram app → Settings → Account type and tools → *Switch to
   professional account*. A personal account cannot be read by the API at all.

2. **A Meta app.** <https://developers.facebook.com/apps> → *Create app* →
   **Other** → **Business** → add the **Instagram** product.

3. **Permissions.** Under *Instagram → API setup with Instagram login*, add
   `@v1_spotting` and request **`instagram_business_basic`** — the minimum scope
   needed to read your own media.

4. **A long-lived token.** Generate one in the same screen. It is valid for
   **60 days** and can be refreshed once it is at least 24 hours old.

Put the token in `INSTAGRAM_ACCESS_TOKEN` and the numeric account id in
`INSTAGRAM_USER_ID`. **Admin → Instagram** then shows *Connected* along with the
resolved account handle.

### What gets stored

Post id, caption, media type, media URL, thumbnail, permalink and timestamp.
The Instagram media id has a unique index, and all writes go through
`upsert_instagram_post()` — so the sync is idempotent and **cannot** create a
duplicate, even if two runs overlap.

Meta's CDN URLs are short-lived signed links. Each sync therefore copies up to
12 images into Supabase Storage, so the grid keeps working long after the
original URL expires. If an image cannot be cached the post still displays,
falling back to the CDN URL and then to a typographic card.

### Keeping the token alive

Long-lived Instagram Login tokens expire after 60 days. Refresh before then:

```
GET https://graph.instagram.com/refresh_access_token
      ?grant_type=ig_refresh_token
      &access_token=<current-token>
```

Meta returns a **new** token string. Update `INSTAGRAM_ACCESS_TOKEN` in your
hosting environment and redeploy. A running process cannot rewrite its own
environment, which is why this step is manual by design.

If the token expires, **Admin → Instagram** shows *Needs attention* with the
specific remedy, the public site keeps serving the last successful sync, and
nothing breaks for visitors.

---

## Transactional email

Four messages, all plain and all optional:

| When | To | Message |
| --- | --- | --- |
| An application is submitted | The applicant | Receipt carrying the reference |
| An application is submitted | Every active administrator | New application alert |
| An application is approved | The applicant | Welcome |
| An application is rejected | The applicant | Decision, with the reviewer's note only if it was marked shareable |

Set `RESEND_API_KEY` and `EMAIL_FROM` (see `.env.example` § 4) and it starts
working. Leave them unset and the site is fully functional without it —
applicants still get their reference on screen and can still check their status.

### How it behaves when things go wrong

**Email never fails a request.** The response with somebody's application
reference is sent first; the mail goes out afterwards via `after()`. A mail
provider that is down, out of quota or unconfigured cannot cost anybody their
submission.

**Nothing is silently lost.** Every intended message is written to
`email_deliveries` *before* the provider is called, so a crash mid-send leaves a
retryable record rather than a message nobody knows about. The admin dashboard
shows the queue, what was sent, and what failed with the provider's own reason.

**Retries are bounded and sensible.** A 5xx, a timeout or a dropped connection
is retried with backoff (1m, 5m, 25m, 2h) up to five attempts, by the
maintenance cron. A 4xx — unverified domain, malformed address — is terminal on
the first attempt, because retrying it for five days helps nobody.

**A message cannot be sent twice.** Every message declares a `dedupe_key` with a
unique index behind it. Clicking Approve twice, a retried cron run, or a
re-submission all resolve to one message. Rejecting and later approving is two
different keys, so that does send both.

### Things it deliberately will not do

* **There is no "send to" field.** Applicant mail goes to the address on the
  application; staff mail goes to active administrators read from
  `admin_profiles`. Nothing in the console can point the mailer at an arbitrary
  address, so it cannot be turned into an open relay.
* **`EMAIL_FROM` is environment-only**, not a setting. Console access does not
  let anybody re-point the platform's mail at a domain they control.
* **Internal notes never reach an applicant.** A rejection reason is included
  only when a reviewer ticked "visible to applicant", and the decision email
  re-reads that flag from the database rather than trusting the request that
  triggered it.
* **Provider errors are redacted** before they are stored, so an API key cannot
  surface in the delivery log an administrator reads.

Three switches on the settings screen turn any of it off: the master switch,
applicant decision mail, and the staff alert. Off means "recorded as skipped",
not "lost".

---

## Scheduled jobs

`vercel.json` registers two crons:

```json
{ "path": "/api/cron/instagram-sync", "schedule": "17 3 * * *" }
{ "path": "/api/cron/maintenance",    "schedule": "47 4 * * *" }
```

Both times are deliberately off the hour, because everything on the internet
fires at :00.

Both endpoints require `Authorization: Bearer $CRON_SECRET`, compared in
constant time. Vercel sends this automatically when `CRON_SECRET` is in the
project environment. **If `CRON_SECRET` is unset they refuse every request** —
they fail closed. The 401 is identical whether the secret was absent, malformed
or merely wrong.

### Instagram sync

A failed sync returns HTTP 200 with `ok: false`. The job ran correctly; it was
Instagram that was unavailable, and a 5xx would only make the scheduler retry a
call that will fail identically. The failure is recorded in
`instagram_sync_logs` and surfaced in the dashboard.

Administrators can also run it on demand with **Sync Instagram Now**, which
requires an admin session and is capped at four runs per fifteen minutes.

### Maintenance

Retries failed email, then trims the tables that would otherwise grow forever:

| Table | Kept | Note |
| --- | --- | --- |
| `rate_limits` | until the window expires | The pressing one — a row per bucket per window |
| `audit_logs` | 365 days | Floors at 30 days, so a mistaken argument cannot erase the recent record |
| `email_deliveries` | 90 days | Terminal rows only. Anything still pending is left alone however old it is |
| `instagram_sync_logs` | 180 days | |

Each step is independent — one failing does not stop the others, and the
response names which failed without returning the underlying error.

**Schedule note:** daily by default, because Vercel's Hobby plan permits only
one run per day per cron. On Pro, change it to `*/15 * * * *` so failed mail
starts moving again within fifteen minutes. The first send attempt is always
inline, so this cron is a backstop, not the main path.

On another host, call either from any scheduler:

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
  https://your-domain.com/api/cron/instagram-sync
curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
  https://your-domain.com/api/cron/maintenance
```

### Health check

`GET /api/health` is unauthenticated and returns `{"status":"ok","database":true}`
with HTTP 200, or 503 when the database does not answer, so an uptime monitor
can alert on the status code alone. It is deliberately worth nothing to an
attacker: no version, no environment names, no configuration detail, no error
text. What is useful for operating the site lives behind admin authentication
on the dashboard.

---

## Deployment

### One click

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmidasmonster%2Fcheck-in-site%2Ftree%2Fclaude%2Fv1-spotting-platform-cwxqcf&env=NEXT_PUBLIC_SITE_URL,NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY,CRON_SECRET,APP_HASH_SALT&envDescription=Supabase%20credentials%20plus%20two%20generated%20secrets%20-%20see%20.env.example&envLink=https%3A%2F%2Fgithub.com%2Fmidasmonster%2Fcheck-in-site%2Fblob%2Fclaude%2Fv1-spotting-platform-cwxqcf%2F.env.example&project-name=v1-spotting&repository-name=v1-spotting)

Vercel will prompt for the six variables it needs. If the repository is
private, import it from your Vercel dashboard instead — the steps below are
identical from that point.

Generate the two secrets first:

```bash
openssl rand -base64 32   # CRON_SECRET
openssl rand -base64 32   # APP_HASH_SALT
```

Instagram and email are intentionally not in that list: the site deploys and
works without either. Add `INSTAGRAM_ACCESS_TOKEN` + `INSTAGRAM_USER_ID`, and
`RESEND_API_KEY` + `EMAIL_FROM`, later without touching anything else. The
dashboard tells you exactly which variable is still missing.

### Vercel, step by step

1. Import the repository.
2. Add every variable from `.env.example` under **Settings → Environment
   Variables**. `NEXT_PUBLIC_SITE_URL` must be your real production origin.
3. Deploy. Both crons in `vercel.json` register automatically. On the Hobby
   plan they run daily; see [Scheduled jobs](#scheduled-jobs) if you want the
   maintenance job to run more often than that.
4. Run the migrations against your production Supabase project.
5. Create the first administrator (above).

### Anywhere else

Standard Next.js: `npm run build && npm start` behind a TLS-terminating proxy.
Two requirements:

- The proxy must set `X-Forwarded-For`, or rate limiting degrades to
  per-instance rather than per-origin.
- Register both crons yourself (see above).

### Post-deploy checklist

- [ ] `/` loads and the entry experience appears
- [ ] `/admin` redirects to `/admin/login`
- [ ] You can sign in, and signing out returns you to the login screen
- [ ] **Admin → Dashboard** shows *Deployment configuration: All configured*
- [ ] **Sync Instagram Now** succeeds and posts appear on `/latest`
- [ ] A test application submits and is visible in the console
- [ ] `/application-status` finds that application with its reference + email
- [ ] The receipt email arrives, and **Admin → Dashboard → Email** shows it sent
- [ ] Approving that test application sends the approval message
- [ ] `curl -fsS https://your-domain.com/api/health` returns `{"status":"ok"}`
- [ ] `curl -I https://your-domain.com` shows the CSP and HSTS headers
- [ ] Delete the test application once you are satisfied

---

## Security model

Security is structural here, not a layer of checks bolted on top. Each
protection below is independent — no single one of them is load-bearing.

### Authorization

Authority comes from exactly one place: **an active row in `admin_profiles`
matching a Supabase-verified session user.** No JWT claim, cookie value, request
header, URL parameter or client flag is ever trusted.

Three independent gates guard the console:

1. **Proxy** (`src/proxy.ts`) — redirects unauthenticated traffic away from
   `/admin`. A convenience; deleting it would make the UI worse, not less safe.
2. **Server guards** — every admin page calls `requireAdminPage()`, every admin
   API route calls `requireAdminApi()`. A direct `curl` still gets 401.
3. **Row Level Security** — every table denies by default. Even with an
   application-level bug, a non-admin session gets zero rows.

Session validation uses `supabase.auth.getUser()`, which verifies the token
against the Auth server rather than trusting the cookie's contents.

### Database

- RLS enabled on all 10 tables, with the permissive default grants **revoked**.
- Anonymous visitors can read exactly two things: published Instagram posts and
  settings flagged `is_public`. Nothing else.
- No browser role can write to `applications`, `application_notes`,
  `application_status_history`, `audit_logs` or `email_deliveries` — ever. Those
  writes happen only through `SECURITY DEFINER` functions granted to
  `service_role` alone. Even a signed-in administrator's session can only
  *read* the mail log, so a compromised admin session cannot forge or erase
  delivery history.
- Every function pins `search_path` so it cannot be hijacked.
- `ALTER DEFAULT PRIVILEGES` ensures new tables are not silently exposed.

### Applicant data

- Status lookup needs the reference **and** the matching email, and returns five
  fields. The SQL function cannot return more.
- Unknown reference, wrong email and malformed input all produce the **same**
  message, and the endpoint pads its response to a constant floor so a hit and
  a miss cannot be told apart by timing.
- References are `V1-` plus 8 unambiguous characters — 32⁸ ≈ 1.1 × 10¹² — and
  lookups are capped at 8 per 10 minutes and 40 per day.
- Rejection reasons reach an applicant only when an administrator explicitly
  publishes one.
- Internal notes have no applicant-facing path at all.
- Outbound mail has no free-text recipient anywhere: applicant messages go to
  the address on the application, staff messages to active administrators read
  from `admin_profiles`. The platform cannot be used as an open relay.
- A rejection email re-reads the "visible to applicant" flag from the database
  rather than trusting the request that triggered it, so an internal-only reason
  cannot leak through the mailer.

### Input

- The same Zod schemas run in the browser and on the server. Only the server's
  verdict counts.
- Every value is normalised (NFKC), stripped of control characters, Unicode
  bidi overrides and zero-width characters, then length-bounded — before it
  reaches a database whose CHECK constraints enforce the same bounds again.
- CSV exports neutralise spreadsheet formula injection.
- Bodies are capped at 64 KB and must be `application/json`.

### Requests

- Every state-changing endpoint verifies `Origin` (CSRF), on top of
  `SameSite=Lax` HttpOnly cookies. The comparison uses `host` only — never
  `x-forwarded-host`, which is a client-settable header and would let a caller
  assert its own origin and switch the check off.
- Rate limits are durable in Postgres, so they hold across serverless
  instances, with an in-process fallback if the database is unreachable.
- Keys are HMAC'd: `rate_limits` never contains a raw IP or email.
- The client IP is taken from headers a proxy *writes*, and from
  `x-forwarded-for` read right-to-left according to `TRUSTED_PROXY_HOPS`.
  Reading it left-to-right — the common mistake — lets any script rotate the
  header and bypass every limit, including sign-in brute-force protection.
  Set `TRUSTED_PROXY_HOPS=0` if nothing sits in front of the app; forwarding
  headers are then ignored entirely.
- Failed validation does not spend the submission budget; only genuine
  submissions do.

### Secrets

- `src/lib/env.ts` starts with `import 'server-only'` — it is a **build error**
  for client code to reach a secret. This is enforced by the compiler, and it
  caught a real leak during development.
- No screen displays a credential; no endpoint returns one.
- Instagram, Graph and mail-provider errors pass through `redactSecrets()`
  before they are logged or stored — including the error text written to
  `email_deliveries.last_error`, which administrators can read.
- `EMAIL_FROM` and the mail API key are environment-only, never settings, so
  console access cannot re-point the platform's mail.
- `EMAIL_API_BASE_URL` refuses any non-HTTPS origin that is not loopback, so a
  typo cannot send the API key over plaintext.
- The admin dashboard reports only whether a variable is *present*, by name.
- `/api/health` is unauthenticated and therefore returns nothing but liveness —
  no version, no environment names, no configuration detail, no error text.

### Headers

Static headers in `next.config.ts`; a per-request nonce-based CSP in
`src/proxy.ts`:

```
Content-Security-Policy      per-request nonce + strict-dynamic
Strict-Transport-Security    max-age=63072000; includeSubDomains; preload
X-Frame-Options              DENY          (plus frame-ancestors 'none')
X-Content-Type-Options       nosniff
Referrer-Policy              strict-origin-when-cross-origin
Permissions-Policy           camera, microphone, geolocation… all denied
Cross-Origin-Opener-Policy   same-origin
```

> **Trade-off, stated plainly.** A nonce-based CSP requires per-request HTML,
> so pages are server-rendered rather than statically prerendered. Caching was
> moved down to the data layer instead (`unstable_cache` with tag revalidation),
> which keeps database load flat. Given that security was a first-class
> requirement and most pages are database-driven anyway, this was the right
> side of the trade — but it is a deliberate choice, not an accident.

### Audit trail

Sign-in, failed sign-in, sign-out, application viewed, approved, rejected, set
under review, note added, deleted, exported, sync started and finished, post
visibility changed, settings changed, role changed.

Status changes, notes and deletions are audited **inside the same transaction**
as the change, so an audit row can never be missing for a write that happened.
Deletion audits capture a snapshot first, so the record survives the row.

Passwords, tokens and keys are never logged.

---

## Testing

### Row Level Security

A complete, runnable suite lives at `supabase/tests/rls_verification.sql`. It
seeds fixtures, asserts 75 guarantees as `anon`, as a signed-in non-admin, as an
admin and as a super admin, then **rolls back** — safe against a real project.

```bash
psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_verification.sql
```

It verifies that anonymous visitors can read published posts but not hidden
ones, applications, notes, history, audit logs or the admin directory; that no
privileged RPC is callable with the anon key; that a signed-in non-admin sees
nothing extra; that one applicant cannot reach another's application; that an
admin can read but cannot write directly; that an ordinary admin cannot
self-promote; that a super admin cannot lock themselves out; that the status
lookup needs both reference and email; and that duplicates are refused by the
database itself.

It also covers the mail and housekeeping layer: that queueing is idempotent and
normalises the recipient; that claiming a message counts the attempt, backs off
on a retryable failure and goes terminal when the budget is spent or the error
is a 4xx; that only an administrator can read the delivery log and even they
cannot insert, update or delete in it; that anonymous callers can neither queue
mail, claim it, harvest administrator addresses nor purge the audit trail; and
that housekeeping deletes expired rate-limit windows and old sent mail while
leaving live windows, recent audit entries and still-pending mail alone.

Every assertion prints `PASS` or aborts the run.

### Caching behaviour worth knowing

Public Instagram reads go through `unstable_cache` with tag revalidation. Next
serves **stale-while-revalidate**, so the first request after an admin hides or
publishes a post can still show the previous state; the second request is
correct. Verified: it converges on request two, every time. This is framework
behaviour, not a bug, but it is why a hidden post may appear once more before
it disappears.

### Unit and regression tests

```bash
npm test           # node:test, no extra dependency
```

80 assertions over the pure logic that has actually broken before: the
`getClientIp` proxy-hop handling behind every rate limit, the `assertSameOrigin`
CSRF check, the redaction applied to stored error text, CSV formula-injection
guarding, the Zod bounds, and the email templates. Both historical bugs — the
left-to-right forwarding-header read and the `x-forwarded-host` CSRF bypass —
are pinned as named tests, and reintroducing either turns the suite red.

The toolchain is Node's own: type stripping for the TypeScript,
`--conditions=react-server` so `import 'server-only'` resolves to the empty
module rather than the guard that throws, and a 30-line resolver hook
(`tests/resolve-alias.mjs`) for the `@/…` alias.

### Application and build

```bash
npm run verify     # typecheck + lint + tests + production build
```

### What was verified at runtime

Against a production build, with the results that shaped the final code:

| Check | Result |
| --- | --- |
| All 12 public routes | 200; `/nonexistent` → 404 |
| Security headers | All present |
| CSP nonce | All 21 script tags carried it |
| `/admin`, `/admin/*` unauthenticated | 307 → `/admin/login`, `next` preserved |
| Admin APIs without a session | 401, even with a valid `Origin` |
| Cross-origin POST | 403 |
| POST with no `Origin` | 403 |
| Cron without / with a wrong secret | 401 |
| Cron with the correct secret | 200 |
| `GET` on POST-only routes | 405 |
| Empty submission | 422 naming all 13 fields |
| Honeypot filled | Generic 400, no field hint |
| Submitted instantly | Generic 400 |
| Rate limiting | 429 with `Retry-After` |
| Status lookup: hit / miss / malformed | Identical body, ~410 ms each |
| Every page with the database unreachable | 200, designed empty states |

Email and housekeeping were verified the same way — a production build against
real PostgreSQL, with a Resend-shaped stub standing in for the provider so
failure modes could actually be triggered:

| Check | Result |
| --- | --- |
| Submission with the mailer healthy | Receipt + admin alert, correct recipients |
| Reference in the HTML *and* the text part | Present in both |
| API key in the request | `Authorization: Bearer …` only — absent from every body |
| Refused duplicate submission | No extra mail |
| Submission while the provider returns 503 | Submission still 200; nothing delivered; queued |
| Maintenance cron after that outage | Delivered the backlog |
| Provider returns 422 | Terminal after one attempt, reason recorded |
| `under_review` / reset to pending | No mail, by design |
| Rejection with an internal-only reason | Reason absent from the HTML and the text part |
| Rejection with a shared reason | Reason present |
| Approve, then approve again | Exactly one message |
| Cron without / with a wrong secret | 401, secret not echoed |
| Expired rate-limit rows | Purged; live windows untouched |
| `/api/health` | 200, and carries no configuration detail |
| Admin dashboard rendered HTML | No key, JWT, salt or cron secret anywhere in it |

---

## Project structure

```
src/
  app/
    (site)/              public website — no authentication anywhere
    admin/
      login/             sign-in (outside the authenticated shell)
      (dashboard)/       console — auth enforced in the layout
    api/
      applications/      public submission + status lookup
      admin/             admin-only; each route authorises independently
      cron/              scheduled sync + maintenance, shared-secret protected
      health/            unauthenticated liveness probe for an uptime monitor
  components/
    brand/               logo, Instagram glyph
    ui/                  design-system primitives
    site/                public marketing sections
    apply/               the four-step application
    admin/               console-specific components
  lib/
    supabase/            server (RLS) · public (cacheable) · admin (privileged)
    instagram/           Graph client · sync engine · error normalisation
    email/               provider · templates · queue and retry · admin reads
    env.ts               server-only configuration accessor
    auth.ts              the authorization guards
    validation.ts        Zod schemas shared by client and server
    rate-limit.ts        durable fixed-window limiter
    cron.ts              constant-time shared-secret check for scheduled jobs
    sanitize.ts          normalisation, redaction, CSV escaping
  proxy.ts               CSP nonce + session refresh + admin redirect
supabase/
  migrations/            ordered, idempotent SQL
  tests/                 the RLS verification suite
```

### Pages

| Public | Admin |
| --- | --- |
| `/` | `/admin/login` |
| `/about` | `/admin` |
| `/latest` | `/admin/applications` |
| `/apply` | `/admin/applications/[id]` |
| `/apply/submitted` | `/admin/instagram` |
| `/application-status` | `/admin/settings` |
| `/privacy`, `/terms` | |

---

## Design system

Monochrome and deliberately restrained: black, off-white, and a single grey
ramp. **No blue anywhere.** The only colour in the product is four small status
dots in the admin console, and status is always spelled out in words too, so
nothing depends on colour alone.

The rhythm comes from alternating full-bleed black and bone sections rather than
from gradients or cards-on-cards. Structure comes from hairlines. Emphasis comes
from type: Inter for text, JetBrains Mono for data, references and timestamps —
the aviation-instrument detail that keeps the product from reading as generic.

Tokens live in `src/app/globals.css` under Tailwind v4's `@theme`. Motion is
150–400 ms with a single easing curve, and `prefers-reduced-motion` is honoured
globally in one place rather than per-component.

Accessibility: semantic HTML, one consistent focus ring, labelled controls,
`aria-live` for async results, 44 px minimum touch targets, `aria-sort` on
sortable table headers, and a skip link. The scroll-reveal animation degrades to
"visible" without JavaScript via `@media (scripting: none)`, so no content can
ever be trapped invisible.

---

## Replacing the logo

The mark is drawn inline so it inherits `currentColor` and works unchanged on
both the black canvas and the light bands.

To drop in the official artwork:

1. Replace the two `<path>` elements in `src/components/brand/logo.tsx`
   (keep `fill="currentColor"`; update the `viewBox` to match your file).
2. Replace `public/brand/v1-spotting-mark.svg` and
   `public/brand/v1-spotting-lockup.svg`.
3. Replace `src/app/icon.svg` and `src/app/apple-icon.svg` (favicons).
4. Update the inline `<svg>` in `src/app/opengraph-image.tsx` (social cards) and
   in `src/app/global-error.tsx`.

Nothing else references the mark.

---

## Licence

All rights reserved. Photographs shared through V1 Spotting remain the copyright
of the photographers who made them.
