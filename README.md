# IIUC Connect

A verified alumni and professional network for International Islamic University Chittagong (IIUC). CSE undergraduate thesis project by Maruf Khan and Md Minhajul Alam, supervised by Jamil As-ad.

## Stack

Next.js 16 (App Router) · TypeScript (strict) · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, Storage) · Zod · Vitest · pgTAP. Everything runs on free tiers.

## Getting started

Requires Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the two values
npm run dev
```

Open http://localhost:3000.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate route types, then run the TypeScript compiler |
| `npm test` | Unit tests (Vitest) |

## Project layout

```
app/                  Routes (Server Components by default)
lib/env.ts            Validated environment variables
lib/supabase/         Supabase clients: browser, server, session refresh
proxy.ts              Refreshes the auth session on each request
types/                Generated database types (do not edit by hand)
supabase/migrations/  SQL migrations, one file per schema change
supabase/tests/       pgTAP tests for Row Level Security
docs/evidence/        Saved test and audit output for the thesis report
```

## Accounts

| Route | What it does |
|---|---|
| `/sign-up` | Create an account with email and password |
| `/sign-in` | Sign in; `?next=/path` returns the member to where they were going |
| `/auth/confirm` | Landing point for the confirmation link Supabase emails |
| `/dashboard` | Signed-in only; shows the member's verification status |
| `/forgot-password` | Ask for a password-reset email (same answer whether or not the address has an account) |
| `/auth/reset` | Landing point for the reset link Supabase emails |
| `/reset-password` | Choose a new password; every other session is signed out |

Supabase dashboard settings these routes rely on (Authentication → URL Configuration):

- **Site URL**: the address the app is served from (`http://localhost:3000` in development).
- **Redirect URLs**: add `<site URL>/auth/confirm` **and** `<site URL>/auth/reset` for every address the app is served from.

With Supabase's default email template, the confirmation link signs the member in only in the browser where they signed up; opened elsewhere it still confirms the email, and they sign in normally. To make the link work on any device, change the "Confirm signup" template link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.

Supabase's built-in email service is for development only: it sends very few emails per hour (see Authentication → Rate Limits) and, per Supabase's documentation, delivers only to members of the project's organization. Once that hourly limit is reached, sign-up shows "We cannot send another email right now". Before anyone outside the team signs up, connect an SMTP provider under Authentication → Emails → SMTP Settings.

Members who are not confirmed can ask for the confirmation email again (on the "Check your email" screen and when sign-in says the email is not confirmed). Members who forget their password use `/forgot-password`.

## Before real members sign up

These need your Supabase dashboard or GitHub account, so the code cannot do them for you. Until they are done, the app is fine for development and demos but not for real members.

1. **Connect an email provider.** Supabase → Authentication → Emails → SMTP Settings (Resend and Brevo both have free tiers). The built-in mailer sends only a couple of emails an hour for the whole project and, per Supabase's documentation, delivers only to members of your Supabase organization. One typo plus one retry can lock everyone out for an hour.
2. **Switch "Confirm email" back on.** Authentication → Sign In / Providers → Email. With it off, nothing checks that an address belongs to the person who typed it. (On for the development project since 24 Nov; do the same on any other project.)
3. **Set the URLs.** Authentication → URL Configuration: Site URL is the production address; Redirect URLs include `/auth/confirm` and `/auth/reset` for production and for `http://localhost:3000`.
4. **Make email links work on any device (recommended).** Authentication → Emails → Templates. Confirm signup: link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`. Reset password: link to `{{ .SiteURL }}/auth/reset?token_hash={{ .TokenHash }}&type=recovery`. With the default templates a link works only in the browser that asked for it.
5. **Set up the deletion of old files** (below).
6. **Create the first admin** (above) and delete any test files left in Storage (both buckets: `verification-documents` and `application-cvs`).
7. **Merge the sprint branches** once the GitHub Actions run on them is green.

### Deleting old files

Once a day (20:30 UTC) the database calls the Edge Function `purge-files` if anything is due (D-063). It deletes at most 100 expired documents, 100 without a claim and 100 CVs:

- **ID documents** whose claim was decided over 30 days ago, and files that no claim points to (for example, the account was deleted), once they are a day old. `purged_at` is set only when the file is gone.
- **CVs** that no application points to, or whose application was withdrawn over a day ago.

It needs no setting in the dashboard. Deploy the function, then run this once per project in the SQL editor:

```sql
select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/purge-files', 'purge_job_url');
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'purge_job_secret');
```

If no run has finished for two days, admins see a warning at `/admin/verifications`. Then look at the function's log, and at `select status, return_message, start_time from cron.job_run_details where command like '%run_purge_job%' order by start_time desc`, which shows a failure if a secret is missing.

## Affiliation verification

A member whose email is confirmed claims to be an IIUC student or graduate and uploads a photo or scan of an ID card or certificate. An admin compares it with the details given and approves or rejects it.

| Route | Who | What it does |
|---|---|---|
| `/verify` | Members | Claim form; then the pending, rejected or verified screen |
| `/admin/verifications` | Admins | Queue of open requests with document links; approve, or reject with a reason |

How it is enforced (all in the database, `supabase/migrations/`):

- A member can only create a claim for themselves and only withdraw their own open claim. They cannot edit, approve or reopen one.
- An admin can approve or reject someone else's open claim, never their own. Rejecting needs a reason the member can read.
- Approving copies affiliation, department, batch and student ID onto the profile and moves the member to `verified_student` or `verified_alumni`. A student ID can belong to one member only.
- Every status change is written to the append-only audit log in the same transaction.
- Files go to the private `verification-documents` bucket, one folder per member (5 MB; JPG, PNG, WebP or PDF; the server also checks the file's first bytes). Members can upload and read their own files; admins read through short-lived signed links. Nobody can change or delete a file through the API.

### Creating the first admin

There is no sign-up path to admin on purpose. After the person has created an account, run this once in the Supabase SQL editor (the database owner may write the protected `role` column; members cannot):

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'admin@example.com');
```

### Known gaps

- **Deleting an account** is at `/profile/delete`. The database checks the password (5 wrong ones an hour, counted in a call of its own), cancels what is coming and refuses the last admin and suspended members (D-067).
- **Files outlive a deleted account by up to two days.** The daily job removes them (see "Deleting old files").
- **Institutional email method** is not open. It needs the IIUC email domain and a working mailer.
- **One file per claim** in the form (the database allows three).
- The queue shows open requests only; decided requests are in the audit log but have no screen yet.

## Profiles and the member directory

| Route | Who | What it does |
|---|---|---|
| `/profile` | Members | Edit headline, job, company, city, industry, skills, about, LinkedIn, GitHub and portfolio addresses and who can find you |
| `/directory` | Verified members | Search and browse verified members, 20 per page |
| `/members/[id]` | Verified members | One member's profile |

- **Search** matches every word you type against name, headline, job, company, city, industry, department, batch and skills (case-insensitive, any part of a word). Filter by students or graduates. It runs on one `search_text` column kept up to date by a database trigger and indexed with `pg_trgm`; at 20,000 profiles a two-word search uses the index and takes about a millisecond.
- **Who can find you** (each member chooses): *Verified IIUC members* (the default) or *Only me*. Visitors who are not signed in, and members who are not verified, can read no one else's profile, also not through the API (D-064).
- **What an admin approved cannot be edited**: department, batch and graduation year have no member write access, and a verified member's name is locked (the database enforces both). Contact details (`profile_private`) never appear in the directory.
- The LinkedIn address must be on `linkedin.com` over https. The database refuses anything else, and the member page re-checks it before showing a link.
- The optional GitHub address must be on `github.com` (or `www.github.com`) over https; the optional portfolio address may be on any host over https. Neither may carry credentials in the host (`https://github.com@evil.example/` is refused), and the member page re-checks both before showing a link (D-025).
- Pages return HTTP 200 for a not-found member (the not-found screen is shown, no data leaks). Next streams the page before the check runs.

## Mentorship sessions

A verified graduate sets weekly availability; a verified member requests a time; the graduate accepts (with a meeting link) or declines.

| Route | Who | What it does |
|---|---|---|
| `/sessions` | Members | Your requests, your sessions (link, close, rate), requests to you; graduates also edit their mentor settings and weekly windows |
| `/members/[id]` | Verified members | A graduate's page lists their open times, each with a "Request this time" form (goal, one or two questions, 15, 20 or 30 minutes) |

- A graduate adds weekly windows (Bangladesh time, at most 8 hours each, at most 10 windows). The database generates 30-minute slots for the next two weeks, at once and then every night at 02:00 Bangladesh time (pg_cron).
- A request waits 72 hours. Unanswered requests expire in a sweep that runs every 15 minutes, and the slot reopens. Accepting needs an https meeting link and creates the session.
- Limits, enforced by the database: 3 live requests per member, one pending request per mentor, and the mentor's own weekly cap (1 to 10). Counts run after the statement, so one request cannot add many rows at once.
- Both people are asked whether a finished session took place, and the first answer stands. With no answer in 3 days it closes as completed with `closed_by` empty, so figures can leave those out. Ratings (1 to 5, optional comment) are blind: each side sees the other's only once both have rated, or 7 days after the session closed.
- A private graduate's slots cannot be requested. The meeting link is visible only to the two people in the session.
- Both people are reminded before a session. No calendar file is made.

## Jobs board

Verified graduates post jobs; verified members apply inside the app and track the answer.

| Route | Who | What it does |
|---|---|---|
| `/jobs` | Members | Open jobs, your applications (with Withdraw), and the jobs you posted |
| `/jobs/new` | Verified graduates | Post a job: title, company, location, type, description |
| `/jobs/[id]` | Members | The job; members apply with an optional message and an optional PDF CV; the poster closes, reopens or deletes it, opens each applicant's profile and CV, and shortlists or rejects each applicant |
| `/jobs/[id]/cv/[applicationId]` | The applicant, the job's poster | Redirects to a 60-second signed link to that application's CV; anyone else gets 404 |

- Limits, enforced by the database: 10 active jobs per graduate and 20 live applications per member, counted after the statement so one request cannot add many rows at once. One application per member per job.
- A closed job disappears for everyone but its poster and admins. Deleting a job deletes its applications. Rejected and withdrawn applications cannot be reopened.
- **CV on an application (D-025):** optional, one PDF of at most 2 MB, kept in the private `application-cvs` bucket at `{applicant_id}/{application_id}.pdf`. The server checks the file's first bytes, not its name. Only the applicant and the poster can open it, and the poster loses access when the application is withdrawn. **Admins cannot open CVs.** To change a CV, withdraw and apply again. A member whose own profile is private is warned on the apply form that the poster cannot open it.
- Not built yet: editing a posted job, search and filters (see D-022).

## Notifications

`/notifications` lists what changed on your verification, sessions, jobs and events; the main nav shows the unread count.

- A notification is a row made by a database trigger: a new session request (to the mentor), an accepted, declined, expired or cancelled request, a new job application (to the poster), a shortlist, rejection or withdrawal. Members cannot create one.
- A row holds a kind and an in-app path only, never a name or text a member typed; the app turns the kind into one fixed sentence (`supabase/functions/send-emails/text.ts`, shared by the app and the emails).
- Members read, mark read (Open, or Mark all as read) and delete their own. There is no setting to turn emails off yet.

### Email

Every five minutes the database calls the Edge Function `send-emails` if a notice is due, and the function sends it through Gmail (D-062). Made-up addresses get nothing, and at most 200 go out in 24 hours, 10 to one person. Until all four secrets exist, nothing is sent.

1. In the SQL editor, once per project:

   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/send-emails', 'email_job_url');
   select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'email_job_secret');
   ```

2. In the dashboard, under Edge Functions → Secrets: `GMAIL_USER` (the address) and `GMAIL_APP_PASSWORD` (a Google app password, not the account's own password).

## Security model

Authorization is enforced in the database with Row Level Security. The app only ever talks to the database with the signed-in user's session and the publishable key, so the UI cannot grant access the database would refuse.

- Users cannot write `role`, `verification_status`, `affiliation` or `reputation_score`. Those change only through database functions that also write an audit event.
- Sensitive personal fields live in `profile_private`, readable only by the owner and admins.
- `verification_events` is append-only for every role.

## Browser checks (Playwright)

`e2e/*.py` drive the running app in Chromium (`pip install playwright && playwright install chromium`, then start `npm run dev`). They read `.env.local` and talk to whatever Supabase project it points at, so use a development project.

- `e2e/security_anon.py` needs no accounts: signed-out redirects, redirect-target abuse, security headers, anonymous database and storage access, narrow-screen overflow. Exits non-zero if a header is missing.
- `e2e/security_member.py` signs up a throwaway member (`audit-user@example.com`), tries privilege escalation and script injection, and leaves the account behind; delete it afterwards in the dashboard or with `delete from auth.users where email = 'audit-user@example.com'`.
- `e2e/safety.py` (suspending a member) changes what people are, so it runs on GitHub and not here: `.github/workflows/browser.yml` starts a throwaway Supabase with the branch's migrations, fills it with `e2e/ci_seed.sql` and keeps the screenshots for 7 days. It runs on every push to a `sprint-*` branch.
- **All scripts at once:** `git push origin HEAD:check/all`. The same workflow then runs 15 scripts, each with its own throwaway database (`e2e/ci_run.sh` seeds and starts them, `e2e/ci_seed_all.sql` holds the people). It takes about 15 minutes and touches nothing hosted. Delete the remote branch afterwards. `directory`, `auth`, `signup`, `recovery`, `security_*` and `perf_signed_in` are not in it.
- `e2e/uat.py` walks every card of the testing kit, as a student and as a graduate, then runs the clean-up: `git push origin HEAD:check/uat`.
- `e2e/privacy.py` checks the two choices for who can find you, with `tmp-forms-2`.
- `e2e/search.py` checks the ranked, typo-tolerant directory search. It needs no empty database: its seed SQL (five accounts with made-up words) is in its docstring, and it leaves nothing behind once you run the clean-up line there. The search evaluation (20 queries, precision@10 and latency against the old search) is `supabase/eval/search_eval.sql`; it deletes every auth user and rolls back, so run it only on a database whose data you can lose.
- `docs/uat/` is the user-test kit: `UAT_Kit.md` (five cards in 40 minutes, script, SUS, consent form), `accounts_setup.sql` and `accounts_cleanup.sql` (the test accounts; paste into the SQL editor), `results_template.csv`, and `sus_score.py` (`python docs/uat/sus_score.py --selftest`, then `python docs/uat/sus_score.py docs/uat/results.csv`).
- `e2e/perf_signed_in.py [runs] [3g]` times five signed-in pages under Slow 4G (or Slow 3G) and 4x CPU against a production build (`npm run build`, `npm run start`); the seed and clean-up are in `docs/evidence/2026-11-25_signed_in_performance.txt`.
- `auth`, `signup`, `verify`, `directory`, `recovery`, `mentorship`, `jobs` and `notifications` are the per-sprint flows (`jobs.py` and `notifications.py` need three seeded accounts and no SQL by hand; `notifications.py` leaves a job behind, so clear `jobs` before running another script). Some need synthetic accounts seeded first (see the top of each file); with "Confirm email" on, insert them straight into `auth.users` already confirmed (with a bcrypt password from `extensions.crypt`) and move them through `private.transition_verification`. `jobs.py` also uploads a real test PDF and leaves it in the `application-cvs` bucket (deleting the job orphans it); remove it in the dashboard or let the daily purge do it. `mentorship.py` also pauses twice (`expiry`, `session`) and names a marker file; run the matching SQL from the docstring at the top of the script, then create that file. Run these in the throwaway database (`check/all`) and never seed an account on the hosted one with a password that is written in this repository: the repository is public and the live site uses that database (D-070).

Security headers (`lib/security-headers.ts`) are unit-tested. The content security policy has no `script-src` yet; see the comment in that file.

## Database tests

`supabase/tests/*.test.sql` are pgTAP tests. Each file runs inside one transaction that is rolled back, so it leaves no data behind. Run a file against the database (Supabase SQL editor, or `supabase test db` with the CLI) and read the TAP report it returns. Saved runs are in `docs/evidence/`.
