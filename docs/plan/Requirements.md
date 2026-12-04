# IIUC Connect — Requirements and Traceability

Created 2026-11-25. This is the seed for Report Chapter 3.3 and 3.6 and for the Chapter 7 table (objective → requirement → test → result). Each requirement has an ID that tests and the report quote.

**How to read the Evidence column.** It names the test file that covers the requirement, not the single assertion. The mapping was made from file names, module scope and the sprint records on 25 Nov; it has **not yet been checked assertion by assertion**. Before the report is written, each row must be tightened to the assertion or check name, and any row that does not hold up is downgraded. A row marked *none* has no automated test and must be tested by hand or dropped from the claims.

**Status values:** Tested (an automated test covers it and passed), Built (code exists, no automated test), Planned (in the Master File, not built), Future (Chapter 8).

**Wording.** These statements were written from the Master File and the code. They have not been reviewed by the supervisor and some will need rewording for the report.

## Functional requirements

| ID | Requirement | Priority | Evidence | Status |
|---|---|---|---|---|
| R-AUTH-01 | A visitor can create an account with an email and password and must confirm the email address before using the app | Must | `lib/auth/schemas.test.ts`, `e2e/signup.py`, `e2e/auth.py`; confirmation link tried by hand 24 Nov | Tested; the "confirm email" switch was turned on 24 Nov and the link tried by hand |
| R-AUTH-02 | A member can reset a forgotten password through an emailed link | Must | `e2e/recovery.py`, `lib/auth/schemas.test.ts`; reset link tried by hand 24 Nov | Tested |
| R-AUTH-03 | Signed-out visitors cannot read any member data | Must | `supabase/tests/001_identity_rls.test.sql`, `e2e/security_anon.py` | Tested |
| R-AUTH-04 | A new member completes onboarding (name, department, batch) before using the app | Must | `lib/profile/schema.test.ts`, `e2e/auth.py` | Tested |
| R-VER-01 | A member can claim to be an IIUC student or graduate and upload a document | Must | `supabase/tests/002_verification_flow.test.sql`, `lib/verification/claim.test.ts`, `e2e/verify.py` | Tested |
| R-VER-02 | Verification moves only along allowed steps and every move is logged append-only | Must | `supabase/tests/001_identity_rls.test.sql`, `002_verification_flow.test.sql` | Tested |
| R-VER-03 | An admin can approve or reject a claim, never their own, and rejection needs a reason | Must | `supabase/tests/002_verification_flow.test.sql`, `e2e/verify.py`; approval tried by hand 24 Nov | Tested |
| R-VER-04 | Uploaded documents are private, readable by the owner and by admins through short links, and are purged after review | Must | `supabase/tests/002_verification_flow.test.sql`, `supabase/tests/018_purge_job.test.sql`, `lib/evidence/purge.test.ts` | Tested; a real run deleted files, the schedule itself has not been seen (D-063) |
| R-VER-05 | Institutional mailbox verification | Should | none | Planned; ID format of the mailbox still unconfirmed |
| R-VER-06 | A verified student can become a graduate with a certificate, stays verified meanwhile, and keeps their ID, batch and section (D-062) | Must | `supabase/tests/017_loop.test.sql` (section 3), `e2e/loop.py` | Tested |
| R-VER-07 | Members are told the result of a verification and admins are told what is waiting (D-062) | Must | `supabase/tests/017_loop.test.sql` (sections 1 and 2), `e2e/loop.py` | Tested |
| R-GRP-01 | A new claim is for CSE, with a plain batch number, a student ID in capitals and, for a student, a section (D-060) | Must | `supabase/tests/015_claim_rules.test.sql` (11), `lib/verification/claim.test.ts`, `e2e/verify.py` | Tested |
| R-GRP-02 | A section is set only from the official directory after an admin approved the claim; no member or admin can type one in, and no admin can place themselves (D-060) | Must | `supabase/tests/014_verified_groups.test.sql`, `e2e/groups.py` | Tested with a made-up directory; the official one has not arrived |
| R-GRP-03 | One rule decides who belongs to the community, a batch or a section, and refuses the other gender's section (D-060) | Must | `supabase/tests/014_verified_groups.test.sql` (section 3) | Tested; events use it |
| R-GRP-04 | An admin can load the directory from a file, all or nothing, without moving members already placed, and settle differences one by one (D-060) | Must | `supabase/tests/014_verified_groups.test.sql`, `lib/groups/directory-csv.test.ts`, `e2e/groups.py` | Tested |
| R-PRF-01 | A member can edit their own profile and cannot edit protected fields (role, verification status) | Must | `supabase/tests/001_identity_rls.test.sql`, `lib/profile/schema.test.ts` | Tested |
| R-PRF-02 | A profile's visibility (public, IIUC community, private) is enforced by the database | Must | `supabase/tests/001_identity_rls.test.sql`, `003_profiles_directory.test.sql` | Tested |
| R-PRF-03 | Contact details are readable only by the owner and admins | Must | `supabase/tests/001_identity_rls.test.sql` | Tested |
| R-DIR-01 | A verified member can search and filter the directory by name, skill, department, batch and industry; results are ranked by field weight and tolerate typos (D-029) | Must | `supabase/tests/009_search_members.test.sql`, `supabase/eval/search_eval.sql`, `e2e/search.py`, `lib/directory/query.test.ts` | Tested; precision@10 and latency measured on synthetic data 25 Nov (`docs/evidence/2026-11-25_search_checks.txt`); `e2e/directory.py` predates D-029 and was not re-run |
| R-DIR-02 | Search never returns a profile the viewer may not read | Must | `supabase/tests/003_profiles_directory.test.sql`, `009_search_members.test.sql` | Tested |
| R-MEN-01 | A verified graduate can create a mentor profile and weekly availability, from which 30-minute slots are generated | Must | `supabase/tests/005_mentorship.test.sql`, `lib/mentorship/time.test.ts`, `e2e/mentorship.py` | Tested |
| R-MEN-02 | A verified member can request a session; a slot cannot be double-booked | Must | `supabase/tests/005_mentorship.test.sql`, `e2e/mentorship.py` | Tested |
| R-MEN-03 | A mentor can accept (with a meeting link) or decline; unanswered requests expire after 72 hours | Must | `supabase/tests/005_mentorship.test.sql` | Tested; expiry job not seen firing on schedule |
| R-MEN-04 | After a session each side leaves feedback that stays hidden until both have submitted | Should | `supabase/tests/005_mentorship.test.sql`, `lib/mentorship/schemas.test.ts` | Tested |
| R-MEN-06 | Mentoring lists upcoming workshops above one-to-one booking (D-060, D-061) | Should | `e2e/events.py` | Tested |
| R-MEN-05 | Both people are reminded before a session (D-062) | Should | `supabase/tests/017_loop.test.sql` (section 4) | Tested; no calendar file |
| R-MEN-07 | Either person says whether a session took place, the first answer stands, and with none it closes after 3 days (D-062) | Must | `supabase/tests/017_loop.test.sql` (section 4), `e2e/loop.py` | Tested; the closing job not seen firing on schedule |
| R-JOB-01 | A verified member can post, close and delete a job; a poster has at most 10 active jobs | Should | `supabase/tests/006_jobs.test.sql`, `lib/jobs/schemas.test.ts`, `e2e/jobs.py` | Tested |
| R-JOB-02 | A verified member can apply once per job, with an optional message, and withdraw | Should | `supabase/tests/006_jobs.test.sql`, `e2e/jobs.py` | Tested |
| R-JOB-03 | Only the poster sees the applications to their job; the poster can shortlist or reject | Should | `supabase/tests/006_jobs.test.sql`, `e2e/jobs.py` | Tested |
| R-JOB-04 | An application can carry an optional PDF CV that only the applicant and the poster can open, and the poster loses access when the application is withdrawn (D-025) | Should | `supabase/tests/008_job_cv.test.sql` (46), `lib/jobs/cv.test.ts`, `lib/evidence/purge.test.ts`, `e2e/jobs.py` | Tested; the daily job has deleted a real file (D-063) |
| R-JOB-05 | The poster can open an applicant's profile from the application list; a private profile is not opened (D-025) | Should | `e2e/jobs.py` (profile link and links shown to the poster) | Tested for a public profile; the private-profile case is written but not exercised in a browser |
| R-PRF-04 | A member can add optional portfolio and GitHub addresses; only https, GitHub only on github.com, no credentials in the host (D-025) | Should | `supabase/tests/008_job_cv.test.sql`, `lib/profile/schema.test.ts`, `e2e/jobs.py` | Tested |
| R-NOT-01 | A member sees in-app notifications for mentorship and job events, and no one can read another member's | Should | `supabase/tests/007_notifications.test.sql`, `lib/notifications/text.test.ts`, `e2e/notifications.py` | Tested |
| R-NOT-02 | Notices are emailed, within a daily limit, to real addresses only (D-062) | Should | `supabase/tests/017_loop.test.sql` (section 5) | Queue tested; no real email sent, the Gmail secrets are not set |
| R-ADM-01 | An admin can be created only by the database owner, never through sign-up | Must | `supabase/tests/001_identity_rls.test.sql`; first admin made by SQL 24 Nov | Tested |
| R-EVT-01 | A verified member can create a get-together, workshop or other event for all of CSE, their own batch or their own confirmed section; the database copies the audience from their record (D-061) | Must | `supabase/tests/016_events.test.sql` (section 1), `lib/events/schemas.test.ts`, `e2e/events.py` | Tested |
| R-EVT-02 | An admin approves each event before anyone else sees it, or rejects it with a reason; the title, text and audience cannot change afterwards (D-061) | Must | `supabase/tests/016_events.test.sql` (sections 2 and 5), `e2e/events.py` | Tested |
| R-EVT-03 | Only an event's audience and admins can see it, and a member who leaves the group loses their seat (D-061) | Must | `supabase/tests/016_events.test.sql` (sections 3 and 6) | Tested |
| R-EVT-04 | Seats are never given twice, and the waiting list moves up in order (D-061) | Must | `supabase/tests/016_events.test.sql` (section 4), `scripts/events-last-seat.mjs`, `e2e/events.py` | Tested |
| R-EVT-05 | The online link is shown only to people going, the organiser and admins; names only to the organiser and admins (D-061) | Must | `supabase/tests/016_events.test.sql` (section 4), `e2e/events.py` | Tested |
| R-EVT-06 | Members are told of decisions, changes, cancellations, a free seat and an event starting within a day (D-061) | Should | `supabase/tests/016_events.test.sql` (sections 2 to 8), `lib/notifications/text.test.ts` | Tested in the app; emails are not switched on |

## Non-functional requirements

| ID | Requirement | Priority | Evidence | Status |
|---|---|---|---|---|
| R-NFR-01 | All authorization is enforced by the database (row level security), not only by the app | Must | all `supabase/tests/*.test.sql`, `e2e/security_anon.py`, `e2e/security_member.py` | Tested |
| R-NFR-02 | The server sends security headers on every response | Must | `lib/security-headers.test.ts`, `e2e/security_anon.py` | Tested |
| R-NFR-03 | The app is installable on a phone, without offline caching (D-024) | Should | `app/manifest.test.ts` | Built; installing on a real phone not tested |
| R-NFR-04 | The app works on a slow mobile connection | Should | `docs/evidence/2026-11-25_performance_checks.txt`, `docs/evidence/lighthouse/` | Partly measured, one run only, signed-out sign-in page: LCP 1.6 s on Slow 4G and 4.9 s on Slow 3G (4x CPU), CLS 0.00, Lighthouse accessibility, best practices and SEO all 100. Functions moved to Singapore next to the database (D-028): median query round trip 799 ms to 37 ms, 15 samples each. Signed-in pages measured the same evening on a local production build against the real database (`2026-11-25_signed_in_performance.txt`, `e2e/perf_signed_in.py`, 5 runs per page): LCP 1.77 to 1.82 s on Slow 4G and 5.17 to 5.24 s on Slow 3G for dashboard, directory, directory search, jobs and sessions, CLS 0.000; demo-sized data, not the live deployment, no real phone |
| R-NFR-05 | The whole system runs on free tiers | Must | `Build_State.md` key identifiers (Vercel Hobby, Supabase free) | Built; the limits it imposes are to be written up for RQ3 |
| R-NFR-06 | The schema, policies and tests can be rebuilt from the repository alone | Must | CI job `database` (all migrations, then pgTAP) | Tested in CI |
| R-NFR-07 | Required environment variables are validated at start-up | Should | `lib/env.schema.test.ts` | Tested |

## Research questions and the requirements that answer them

| Question (Report Plan 1.3) | Answered by |
|---|---|
| RQ1: access control at the database layer, verified by denial tests | R-NFR-01, R-AUTH-03, R-PRF-02, R-PRF-03, R-DIR-02, R-VER-04, R-JOB-03, R-GRP-02, R-GRP-03 |
| RQ2: search inside PostgreSQL, precision@10 and latency | R-DIR-01 (measured on synthetic data: 20 queries, 2,000 members; real-user relevance is for the UAT) |
| RQ3: complete platform on free infrastructure | R-NFR-05 |
| RQ4: usability of verification and mentorship | R-VER-01, R-MEN-01, R-MEN-02 and the UAT (dates not set) |

## Gaps this file shows

1. The search measurement for R-DIR-01 is on synthetic data with relevance rules written by one person, and its latency grows linearly with membership (274 ms p95 at 5,000 members). For R-NFR-04 the signed-in pages were measured only on a local build with demo-sized data; the live site and a real phone are not.
2. R-JOB-04's file cleanup has not been seen deleting a real file, and the private-applicant case of R-JOB-05 has not been exercised in a browser.
3. Several "Tested" rows depend on cron jobs that have not been seen firing on schedule (R-VER-04, R-MEN-03).
4. The institutional-mailbox requirement, R-VER-05, is open until the student ID format is confirmed.
5. The evidence mapping above has not been checked assertion by assertion.

Update this file at the end of each session with the status changes.
