# IIUC Connect — Build State

Updated: 2026-12-05 · Features stop on 25 December (D-064) · Pre-defense: about early January 2027, exact date to be confirmed

## Today's position

On 6 December the frontend was reviewed and fixed on the branch `sprint-polish` (task C3d): skip link and landmarks on the public pages, 44 px tap targets, distinct graduate badges, a marked current icon in the header, print styles and a few wordings. Public pages were measured in a browser; the signed-in pages were reviewed in source and then passed CI's browser scripts (run 47562053933), but no person has looked at them. Released on 6 December (owner's yes), merged with the admin pages. Evidence: `docs/evidence/2026-12-06_frontend_review.txt`.

On 6 December the admin overview (`/admin`) and the admin record (`/admin/audit`) were built on branch `sprint-admin` (D-075). **Released on 6 December (owner's yes).** CI and all browser scripts passed at `52830a7`, `e2e/admin.py` among them (run 47562054256); no person has looked at the screens. `sprint-admin` and `sprint-help` both start from `536ee60`; expect small conflicts in the records and in `.github/workflows/browser.yml`. Evidence: `docs/evidence/2026-12-06_admin_overview.txt`.

On 5 December four pieces were built ahead of their week (D-072) and **released the same day** on the owner's yes (merge `a7a1eb6`): a closing date on jobs, made-up events up to 30 January, twelve database assertions for rules that no test noticed when broken, and fixes for large text on a phone (D-073). 898 database assertions pass in CI. The signed-in pages were checked with the released code against the hosted database, not on the live address. The motion that cannot be stopped (audit B5) waits for the owner. Written help has a one-page design that waits for a yes (B2). Evidence: `docs/evidence/2026-12-05_phase_c_release.txt`.

Accounts, verification, directory, mentorship, jobs, in-app notifications, and a full frontend redesign are merged to `main`. The redesign (D-031, D-032) landed at `b95a687` on 26 Nov with logic fixes for profile view, sign-up link, landing redirect, bookable-slot timing, dashboard mentor filter, and student sessions. Work happens on `main`, which Vercel deploys to `iiuc-connect.vercel.app`. Email notifications are wired (D-033, 27 Nov): a cron at `/api/cron/send-notifications` runs once a day via Vercel Cron (D-037), reads un-emailed notification rows with the service-role key, and sends via Resend's REST API. It needs `RESEND_API_KEY` and `NOTIFICATIONS_FROM` on Vercel to activate (see `.env.example`). Reminders and the calendar file are not built. The Supabase auth email sender (Gmail SMTP) works. The landing page was rebuilt on 27 Nov as a scrolling globe with a glass navbar (D-034), and the same forest palette now covers every page (D-035). The globe spins for reduced-motion visitors too (D-036). Checked 1 Dec: lint, typecheck, 308 unit tests, build, contrast script, `e2e/landing.py` 31 of 31 in three runs. `e2e/ui_audit.py`: 0 problems (17 routes as admin, 6 unverified). Not re-run: the functional signed-in scripts. All of this was merged into `main` on 1 Dec. The 5-minute cron made Vercel reject every deployment from `eda46f7` on, so the live site stayed on `4ba3c77` until that merge. On 2 Dec a website-wide motion system (D-038) was built on the branch `redesign/motion`: lint, typecheck, 308 unit tests, build, `landing.py` 31 of 31 and `ui_audit.py` 0 problems on 17 routes all pass. It is not pushed or merged, and has not been tried on a real phone. On 2 Dec the "How it works" section was pinned and the landing page made interactive (D-039), and every page got fuller content with new `/about`, `/help`, `/privacy`, 404 and error pages (D-040), on the branch `redesign/content`. Lint, typecheck, 308 unit tests, build, `landing.py`, `ui_audit.py` (21 routes) and the new browser checks pass; not pushed, not merged, not tried on a real phone. `e2e/verify.py` was edited for the new dashboard headline but not run. On 2 Dec night the Pause motion button and the See the globe link were removed (D-041, an accessibility trade-off the Decision Log records), and the wording of every page was checked and fixed (D-042).

On 2 Dec night the directory search got two fixes for misspelt words (D-044) and now also finds members by meaning (D-045): a Supabase Edge Function `embed` runs gte-small, `search_members_hybrid` merges keyword and meaning matches, and the directory falls back to words only if the embedding step fails. Applied to the development database, not pushed; 14 new and 38 old pgTAP assertions pass there, `e2e/search.py` was not extended. Tightened the same night (D-046): profiles with no content get no embedding and meaning-only results are capped at 10. The supervisor's AI-use policy is unanswered, so this should not go into the report until it is.

Later on 2 Dec the meaning match was made stricter (D-047): scores are now measured after removing the average profile, because a fixed cosine floor let unrelated people through on short queries such as "ai". The development database now also holds 64 labelled demo members, 10 mentors, 14 jobs, 13 applications and 5 mentorship requests (`supabase/demo/demo_data_more.sql`, removed by `demo_cleanup.sql`), and the directory search box stays on screen while results load (D-048). The `embed` function embeds headline, role, company, industry, skills and bio only. Not yet pushed.

On 3 Dec scroll-driven motion was made to glide (it played in three frames with OS animations off), the mouse wheel now scrolls smoothly and transitions were softened site-wide (D-049). Still to be tried on the owner's laptop and a phone.

The member-facing forms have a new layout matching the approved design (D-057, D-058, `e2e/forms.py`). Three lasting test accounts exist (D-059, `e2e/test_accounts.sql`): delete them before real members are onboarded. For the forms, reset password and resend confirmation were not exercised in a browser, and no real phone has been tried.

The section called People is now Network (D-056). Piece 1 of the new build order, the directory filters (D-055), is built: department, batch, graduation year, location, industry and open to mentor. Next was profile photos; D-060 replaced that order (see below). `e2e/directory.py` was not rerun: it needs seeded accounts, one of them an admin, with passwords that are public in this repository, on the database behind the live site.

On 4 Dec the scope became CSE only and the build order changed (D-060). The first piece, verified groups, is built and live: members give a batch and section when they verify, an admin checks the card, and only the official directory, uploaded at `/admin/directory`, can confirm a section. `/profile` shows a member their groups. `private.in_audience` is the one rule that events, the feed and chats must use. The hosted database holds a made-up directory (IDs starting `DEMO-`): run `demo_cleanup.sql` before the real one is loaded. Evidence: `docs/evidence/2026-12-04_verified_groups_checks.txt`.

Events and workshops (D-061) are built and live, the second piece of that order. A verified member creates an event for all of CSE, their batch or their section; an admin approves it at `/admin/events`, linked from Home with the number waiting. Seats, a waiting list, changes, cancelling and notifications work; workshops also show on Mentoring. Six made-up events run until 20 December (`supabase/demo/demo_events.sql`). 441 unit tests and 588 pgTAP assertions pass. Evidence: `docs/evidence/2026-12-04_events_checks.txt`. 

Closing the loop (D-062) is built and live, the first step of the plan review of 4 December: verification results, admin alerts, session reminders, either person closing a session, students becoming graduates, and an email sender. 440 unit tests and 643 pgTAP assertions pass. Evidence: `docs/evidence/2026-12-04_loop_checks.txt`. **Blocked on the owner:** `GMAIL_USER` and `GMAIL_APP_PASSWORD` in Supabase → Edge Functions → Secrets; until then no email goes out.

Old ID documents and CVs are now deleted daily from Supabase (D-063), with a warning for admins if it stops. A real run deleted three test files. 410 unit tests and 668 pgTAP assertions pass. Evidence: `docs/evidence/2026-12-04_purge_checks.txt`. **To look at:** whether the first scheduled run (4 December, 20:30 UTC) cleared the other 21 files. The first real ID document is due on 24 December.

Phase A (safe basics) is live since 4 December (A13, merge `b749f42`, `docs/evidence/2026-12-04_phase_a_release.txt`). In it: profiles are for verified members only (A1, A2) and an admin can suspend a member and lift it, who then sees only the reason and whom to write to (A3 to A5). Members can report a member, a job or an event, and admins work through the reports at `/admin/reports` and can close a job for good (A6 to A8, D-066, `docs/evidence/2026-12-04_reports_checks.txt`). Members can delete their own account with their password, and the rules are at `/rules` (A9 to A11, D-067, `docs/evidence/2026-12-04_delete_account_checks.txt`). The whole phase was then reviewed and tested by two agents that did not build it, and what they found is fixed (A12, D-068, `docs/evidence/2026-12-04_phase_a_checks.txt`). 867 pgTAP assertions, 426 unit tests and 14 browser scripts (610 checks, and 26 pages at three widths) pass in CI. **Still missing: the contact address for suspended members (O7). Next: T1.1, rehearsing the testing kit.** Evidence: `docs/evidence/2026-12-04_privacy_checks.txt`, `docs/evidence/2026-12-04_suspension_checks.txt`, `docs/evidence/2026-12-04_suspension_screens_checks.txt`. **Next: A12, the check of the whole phase, then A13, the release, with the owner's yes.** The database types were extended by hand and are generated again at the release.

The testing kit is ready (T1.1, T1.2, D-069): five cards, about 40 minutes, one account per person, two SQL files for the accounts. A script finished every card as a student and as a graduate; no person has. **Blocked on the owner and the supervisor:** consent wording and ethics (O2), then five people. While preparing it, old test accounts with public passwords were found on the live site's database and locked (D-070).

The real site (separate database, switch, invitations; B9 to B15) waits until the thesis is defended and is not part of the report (D-071).

The bibliography is checked (D7): use only `docs/plan/Bibliography.md`. **For the authors:** open every source before citing it. **IIUC already has an alumni site and NSU's alumni have a checked network, so the report's gap must be worded with care** ("Platforms seen" there). Limits on mentoring requests are not new either: Graduway has them. The Labour Force Survey 2024 has been read; its figures, with tables and pages, are in section 2 there.

**What is done and what is next is kept in `docs/plan/Tasks.md` (D-064).** This file records the state in words; "Next up" below is history.

## Key identifiers

| Thing | Value |
|---|---|
| GitHub repo | `maruf99khan/iiuc-connect` |
| Local folder | `D:\dev\iiuc-connect` (Maruf) |
| Supabase project | `iiuc-connect`, ref `zhogqnudiosaqihzvkiq`, Singapore, free plan; the development database (D-016), kept empty between runs |
| Vercel project | `iiuc-connect`, id `prj_Pm4jRUeatW9D3bYDXO7DIi2Mj5wl`, team `maruf khan's projects` |
| Framework | Next.js 16.4.6, React 19.3, Tailwind 4, Node 22+ |
| Latest migration | `20261206130000_delete_account` |
| CI | GitHub Actions: `verify` (lint, typecheck, test, build) and `database` (all migrations, pgTAP). Supabase CLI pinned to 3.3.0 |

## Plan against actual (dates from Master File v2.1, section 12)

| Plan date | Work | Status |
|---|---|---|
| 17 Nov | Accounts, repo, scaffold, identity schema and RLS | Done |
| 18 Nov | Authentication, onboarding | Done, with password sign-in instead of email OTP (D-021, Proposed) |
| 19 Nov | Verification: institutional mailbox, document upload, state machine, audit | Done; institutional-mailbox ID format still unconfirmed |
| 20 Nov | Admin queue, profile view and edit, privacy | Done |
| 21–22 Nov | Directory, search, filters; identity tests | Done. The search was a plain substring match until 25 Nov, which did not match thesis claim 3; rebuilt to the claimed design (weighted, ranked, typo-tolerant) and measured, D-029 |
| 23–25 Nov | Mentorship end to end | Core done 24 Nov (rebuilt to the plan, D-018 to D-020); reminders and `.ics` not built |
| 26 Nov | Frontend redesign | Done 26 Nov: full page rebuild (D-031) with IIUC crest colours, Plus Jakarta Sans, shared component library, app shell; design direction C, editorial portraits (D-032). Logic fixes: profile view, sign-up link, landing redirect, bookable-slot timing, dashboard mentor filter, student sessions. E2e not re-confirmed after redesign. |
| 27 Nov | Notifications, reminders, events | In-app notifications done 24 Nov (D-023). Email notifications done 27 Nov (D-033): Resend via raw fetch, cron daily since D-037, `emailed_at` column, vercel.json updated. Needs `RESEND_API_KEY` + `NOTIFICATIONS_FROM` on Vercel. Reminders and `.ics` not built. |
| 28 Nov | PWA, performance, security pass | Security headers done. Installable manifest and icons done 24 Nov, no service worker (D-024). Performance measured 25 Nov (D-028): signed-in LCP 1.8 s Slow 4G / 5.2 s Slow 3G on a local production build; not re-measured after D-031/D-032 and not yet on the live site |
| 29 Nov | Feature freeze, full test run, evaluation scripts | |
| 30 Nov – 2 Dec | UAT with 10 participants | Participants not found yet |

## What exists now

- Database: identity, verification (state machine, append-only audit), directory, and mentorship (`mentor_profiles`, `mentor_availability_rules`, `mentor_slots`, `mentorship_requests`, `sessions`, `session_feedback`), with RLS, triggers, and pg_cron jobs for expiry and nightly slot generation.
- App: sign-up and sign-in, password reset, onboarding, verification submit and admin review, profiles with privacy, directory with search and filters, mentorship screens at `/sessions` and `/members/[id]`. Full frontend redesign (D-031, D-032): IIUC crest palette (green `#0f5132`, maroon `#7f0218`, navy `#0f0165`), Plus Jakarta Sans, shared `components/ui` and `components/shell`, app shell with top bar (desktop) and bottom tab bar (mobile), editorial portrait layout across all pages.
- Jobs board: `jobs` and `job_applications` with RLS, limits and status moves; screens at `/jobs`, `/jobs/new`, `/jobs/[id]`. Applications can carry an optional PDF CV (private bucket, applicant and poster only, admins excluded) and the poster can open the applicant's profile, which can list GitHub and portfolio addresses (D-025).
- In-app notifications: trigger-made rows for mentorship and job events, owner-only read, `/notifications` and an unread count in the nav. Email notifications were first wired as (replaced by D-062): daily Vercel Cron at `/api/cron/send-notifications` queries un-emailed rows and calls Resend. Activated once `RESEND_API_KEY` and `NOTIFICATIONS_FROM` are set on Vercel.
- Tests (4 Dec): 507 pgTAP assertions across 14 files, all passing in CI, 405 unit tests, `e2e/*.py` Playwright scripts including `mentorship.py` (25 checks), `jobs.py` (44), `notifications.py` (17) and `search.py` (20). `e2e/directory.py` predates D-029 and has not been re-run (it needs its own empty world).
- Demo data: `supabase/demo/demo_data.sql` fills a test database with six members, two mentors with open slots, five jobs and an application; `demo_cleanup.sql` removes it all. The hosted development database currently holds the demo data and two real test accounts (a verified student and an admin), to be deleted after testing.
- Report records: `docs/plan/Requirements.md` (requirement IDs mapped to tests, seeded 25 Nov, not yet checked line by line) and the Master File's new section 14, "Amendments since v2.1".
- Search: `search_members()` ranks by field weight and tolerates typos (D-029). On synthetic data (20 queries, 2,000 members) normalised P@10 is 1.000 against 0.914 for the old search on plain queries and 1.000 against 0.000 on typo queries. Server-side p95 latency is 109 ms at 2,000 members and 274 ms at 5,000 (the old search: 3 and 6 ms); it grows linearly because the search scans every profile.
- Evidence for each sprint in `docs/evidence/`; the latest are `2026-11-25_signed_in_performance.txt`, `2026-11-25_search_checks.txt`, `2026-11-25_performance_checks.txt` and `2026-11-25_job_cv_checks.txt`.

## Next up

000. **Drafted 25 Nov (D-030, Proposed):** the user-test kit in `docs/uat/` (script, task cards, observer sheet, SUS, consent form, results sheet, `sus_score.py` with a passing self-check). Events tasks added 4 Dec; the consent text changed too. Waits on the supervisor for consent wording and any ethics sign-off, and on recruiting 10 participants. Nobody has done the tasks yet.

00. **Done 26 Nov (D-031, D-032), merged to `main` at `b95a687`:** full frontend redesign and logic fixes. E2e suite not re-confirmed against the new UI; `e2e/auth.py` was the last run interrupted.

0. **Done 25 Nov (D-029/D-025), on `main`:** directory search rebuilt (weighted, ranked, typo-tolerant); PDF CVs per job application; portfolio and GitHub fields. Not proven: `e2e/directory.py` against the new search; cleanup route deleting a real CV file (needs the service key and cron secret).

1. CI is green on `b95a687`. From now on: lint, typecheck and unit tests before every push to `main`, and read the CI result after (a broken push reaches the testers).
2. PWA, performance and security pass (28 Nov). Email notifications and reminders once the app's server has the Gmail sender (a Vercel environment setting).
3. Negative control for `005_mentorship.test.sql` (a deliberately broken policy must fail it).
4. Citation audit of the v1 bibliography: done on 4 December 2026 (D7), see `Bibliography.md`.

## Waiting on the team

- [ ] Official CSE student directory as a spreadsheet (student ID, full name, batch, section such as 4DM), with the department's written permission. Section groups stay closed until it is loaded (D-060). Remove the made-up rows first.
- [ ] Invite Minhajul to the GitHub repository and the Supabase project.
- [x] Project Gmail account, 2-Step Verification, app password, entered in Supabase SMTP settings (D-010). Done 24 Nov; an invitation email arrived. Supabase's SMTP covers auth emails only; app emails need the same sender in the server's environment.
- [x] "Confirm email" turned back on 24 Nov. A real sign-up, the confirmation link and the password-reset link were each tried by hand with real mailboxes and worked.
- [x] Redirect URLs for `/auth/confirm` and `/auth/reset` on `http://localhost:3000` (done 24 Nov).
- [x] The two email templates (Confirm signup, Reset password) now link to the app's own pages, with a designed layout. Done 24 Nov.
- [ ] Production address is now known: `https://iiuc-connect.vercel.app`. In Supabase Authentication → URL Configuration set the Site URL to it and keep `/auth/confirm` and `/auth/reset` redirect URLs for it (and for `http://localhost:3000`). Until then confirmation emails link to localhost and testers cannot finish signing up.
- [ ] Vercel → project Settings → Deployment Protection → Vercel Authentication: switch off, so testers can open the address without a Vercel login (a free database with dummy data, so the owner accepted the exposure on 25 Nov).
- [x] `SUPABASE_SECRET_KEY` and `CRON_SECRET` on Vercel: no longer needed (D-062, D-063).
- [ ] `RESEND_API_KEY` and `NOTIFICATIONS_FROM` on Vercel (see `.env.example`). Sign up at resend.com (free tier); verify a sender domain or use `onboarding@resend.dev` for internal testing only.
- [x] First admin on the development database made 24 Nov with the README's SQL; approval of a real student claim was tried by hand and worked. Repeat on any other database.
- [x] Leftover test files in both buckets: the daily job deletes them (D-063).
- [ ] Turn on leaked-password protection (Authentication, password security). The security advisor flags it; it is an Auth setting, not code.
- [ ] Decide D-021: keep password sign-in or build email OTP.
- [ ] Student ID format: what each character of `c231226` means; letters for other departments.
- [ ] Do alumni keep access to their `ugrad.iiuc.ac.bd` mailbox?
- [ ] Supervisor's answers: report template, citation style, pre-defense expectations, AI-use policy, ethics sign-off.
- [ ] 10 UAT participants (5 students, 5 alumni) for 30 Nov – 2 Dec.
- [ ] May Claude read `IIUC_Connect_Project_Proposal.docx` and the presentation template? The proposal may promise features the plan cut.
- [ ] Manual tests on real accounts and phones (list in the 24 Nov checklist; iOS Safari and dark mode included).

## Open technical items

- Lock `department`, `batch`, `graduation_year` after institutional verification.
- `npm audit`: moderate advisories in the ESLint toolchain, development only. Re-check before the defense.
- Performance advisor INFO: `session_feedback_reviewer_id_fkey` has no covering index; `profiles_dept_batch_year_idx` unused. `profiles_search_text_idx` (trigram) is no longer used by the directory since D-029 and will be flagged as unused once the advisor has seen it; drop it or keep it for the planned shortlist.
- Search latency grows linearly with membership (about 55 microseconds per member per query; 274 ms p95 at 5,000 members). No target is set. If the network ever passes a few thousand members, add the GIN index on `search_vector` and a trigram shortlist (D-029).
- pg_cron: `purge-files`, `close-sessions` and `nudge-admins` have not been seen firing on schedule; others have.
- Docker Desktop does not start on Maruf's machine, so the local Supabase stack runs only in CI.

## Risks

- Five days to the freeze. "Could" items drop first.
- Finding 5 alumni for UAT at short notice.
- Supabase pauses a free project with too little activity in 7 days, after an email about a week before. Scheduled jobs inside the database may not count as activity, so open the site every day before a test or the defense. **The free plan has no automatic backups**, and no copy of the live site's database is made today.
- Email deliverability on a free sender.
- AI-use policy unknown; must be settled before the report is written.

## 3 Dec: site-wide visual layer (D-050)

All pages now carry the landing page's motion and motif. Open: try it on the owner's laptop and a phone before 5 Dec; run the signed-in flow scripts; the other `e2e-*` accounts on the development database stay, locked (owner, 4 December, D-070); they go with the other test accounts before real members are onboarded. The leftover admin test account `e2e-ui-audit@example.com` was demoted to member and banned on 3 Dec; to reuse it, clear `auth.users.banned_until` and delete it afterwards.

## 3 Dec: per-page drawings (D-051) and a full review

Done: each kind of page has its own drawing. The audit and design review of 22 pages is in `docs/evidence/2026-12-03_audit_and_critique.md`; nothing from it is fixed yet. Most urgent before 5 Dec: the Sessions and dashboard pages show an admin other members' sessions as their own, and the privacy page does not say that admins can read applications and session requests.

## 3 Dec: first-priority review findings (D-052)

Fixed: admin seeing others' sessions, privacy wording, unlabelled nonsense search results, one-tap approval, test entries in the demo data. Still open from the review: the looping motion has no pause control (an owner decision, D-043), and the P2 and P3 findings. The `e2e` scripts that use the hidden test accounts (`mentorship.py`, `jobs.py`, `notifications.py`) need those profiles set back to `iiuc_community` first.

Found while cleaning up: an admin account that has decided a verification request cannot be deleted. The foreign key tries to clear `reviewer_id` and the guard in `20261122085521_verification_flow.sql` refuses to change a decided request. Deleting the applicant first worked. Fixed the same day (D-053).
