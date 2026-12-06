# IIUC Connect — Decision Log (Thesis Appendix F)

---

Decision #: D-001
Date: 2026-11-16
Module: Platform
Decision: Build on Next.js 16 instead of Next.js 14.
Rationale: Next.js 14 reached end of life on 26 October 2025 and receives no security patches. A thesis claiming security as a contribution cannot pin an unsupported framework.
Alternatives considered: Next.js 14 (unsupported); Next.js 15 (maintenance ended October 2026).
Trade-offs accepted: Fewer tutorials for the newest major; v1 notes written for 14 need re-checking against current docs.
Source: Next.js Support Policy, https://nextjs.org/support-policy
Status: Accepted

---

Decision #: D-002
Date: 2026-11-16
Module: Scope
Decision: Reduce from nine modules to a prioritized core (see D-012 for the final priority order).
Rationale: The thesis claims depend only on the core; breadth would cost depth of testing and evaluation.
Alternatives considered: Full v1 scope; mentorship-only.
Trade-offs accepted: Less feature breadth in the demo.
Source: Master File v2.1, section 4.
Status: Accepted

---

Decision #: D-003
Date: 2026-11-16
Module: Mentorship
Decision: Implement availability and booking natively in PostgreSQL instead of integrating Cal.com.
Rationale: Booking integrity (one pending request per pair, no double-booked slot, 72-hour expiry) is enforced and tested with database constraints, which is itself a contribution. It is free with no external limit, and mentors need no second account.
Alternatives considered: Cal.com free plan (per-mentor account friction, webhook dependency, core logic outside the evaluated system).
Trade-offs accepted: No sync with mentors' personal calendars; mentors paste their own meeting link; we send an .ics file.
Source: PostgreSQL documentation, Partial Indexes and Unique Constraints.
Status: Accepted (team asked for the best free option, 2026-11-16)

---

Decision #: D-004
Date: 2026-11-16
Module: Authorization
Decision: Protect role, verification_status, affiliation and reputation_score with column-level grants; change them only through SECURITY DEFINER functions.
Rationale: RLS is row-level. An "update own row" policy alone lets a user set their own role or verification status.
Alternatives considered: BEFORE UPDATE trigger; separate table for privileged columns.
Trade-offs accepted: Every new editable profile column must be added to the grant list.
Source: Supabase, Row Level Security; PostgreSQL, GRANT.
Status: Accepted. Implemented in migration 20261116104143; proven by pgTAP tests 29–31 and 45.

---

Decision #: D-005
Date: 2026-11-16
Module: Mentorship
Decision: Enforce "one pending request per mentee–mentor pair" with a partial unique index WHERE status = 'pending'.
Rationale: v1's UNIQUE (mentee_id, mentor_id, status) also blocked any second completed or declined request between the same two people, and an RLS-only check is unsafe under concurrent inserts.
Alternatives considered: RLS WITH CHECK subquery; application-level check. Both have race conditions.
Trade-offs accepted: None significant.
Source: PostgreSQL documentation, Partial Indexes.
Status: Accepted

---

Decision #: D-006
Date: 2026-11-16
Module: Authorization
Decision: Server code uses a session-bound Supabase client by default; the privileged key is confined to webhooks and scheduled jobs.
Rationale: v1 specified the service-role key for the general server client, which bypasses RLS and makes every policy and test meaningless for server-rendered pages.
Alternatives considered: Privileged client everywhere with manual checks.
Trade-offs accepted: Some admin operations need explicit SECURITY DEFINER functions.
Source: Supabase, Server-Side Auth for Next.js (creating-a-client guide and the official `examples/auth/nextjs` code).
Status: Accepted. Implemented in `lib/supabase/server.ts`. No privileged client exists in the codebase yet.

---

Decision #: D-007
Date: 2026-11-16
Module: Search
Decision: Build on PostgreSQL full-text search first, then add Typesense, and report both.
Status: Superseded by D-009

---

Decision #: D-008
Date: 2026-11-16
Module: Privacy
Decision: Store student ID, institutional email, phone and personal email in a separate owner-and-admin-only table instead of per-field visibility flags on profiles.
Rationale: RLS cannot hide individual columns.
Alternatives considered: Masking views; per-field flags enforced in application code.
Trade-offs accepted: Coarser privacy control than v1 promised.
Source: Supabase, Row Level Security.
Status: Accepted. Implemented as `profile_private`; proven by pgTAP tests 20, 25, 41, 43.

---

Decision #: D-009
Date: 2026-11-16
Module: Search
Decision: PostgreSQL full-text search with weighted tsvector and pg_trgm is the production search. Typesense is used, at most, for a time-boxed comparison on its one-time free credit.
Rationale: The project is free-tier only. Self-hosted Typesense needs a paid server; Typesense Cloud gives a one-time 720-hour credit that does not renew. PostgreSQL search runs inside the existing free Supabase database, needs no sync pipeline, and respects RLS natively.
Alternatives considered: Typesense self-hosted (paid VPS); Typesense Cloud (credit expires); Algolia free plan (external index of personal data, sync pipeline to build in limited time).
Trade-offs accepted: Weaker typo tolerance and ranking control than a dedicated engine; no instant-search-as-you-type at scale.
Source: PostgreSQL documentation, Full Text Search and pg_trgm; Typesense Cloud free tier terms.
Status: Accepted

---

Decision #: D-010
Date: 2026-11-16
Module: Email
Decision: Use custom SMTP for authentication and application email through a dedicated project Gmail account with an app password. Move to Resend if the team later obtains a domain.
Rationale: Supabase's built-in mailer is limited to 2 emails per hour and delivers only to project team members, so real users could never receive an OTP. Resend's free tier needs a verified domain to send to arbitrary recipients, and the team has none.
Alternatives considered: Supabase default mailer (unusable); personal Gmail (exposes a personal address to participants and stores its app password in project settings); paid email plans (excluded).
Trade-offs accepted: Gmail has daily sending caps and weaker deliverability; acceptable for a prototype and UAT with about 10 users.
Source: Supabase, Send emails with custom SMTP, https://supabase.com/docs/guides/auth/auth-smtp
Status: Accepted. Account being created by the team; wiring happens in Sprint 2.

---

Decision #: D-011
Date: 2026-11-16
Module: Verification
Decision: Students verify by OTP to their institutional mailbox (pattern like c231226@ugrad.iiuc.ac.bd), with student ID and department derived from the address. Alumni verify by document review.
Rationale: The institutional mailbox is an existing, free proof of affiliation. Alumni may not retain mailbox access, so they need a separate path.
Alternatives considered: Document review for everyone (slow, admin bottleneck); domain check without OTP (trivially spoofed).
Trade-offs accepted: Mailbox control does not prove current enrolment; stated as a limitation.
Source: Team knowledge of IIUC email format; Supabase Auth OTP documentation.
Status: Accepted (ID format breakdown to be confirmed)

---

Decision #: D-012
Date: 2026-11-16
Module: Scope
Decision: Execute the 12-sprint plan in 19 days with a Must / Should / Could priority order and a feature freeze on 29 November.
Rationale: Pre-defense is 5 December 2026 and the report is due with it. Ordering by thesis value means anything cut comes from the bottom, and the last week is reserved for evaluation and user testing, which the report cannot do without.
Alternatives considered: Attempting the full v2.0 scope (no time left for evaluation); building until the last day (no measured results).
Trade-offs accepted: Events, weekly digest, web push and offline reading may be documented as designed but not implemented.
Source: Master File v2.1, sections 4 and 12.
Status: Accepted

---

Decision #: D-013
Date: 2026-11-16
Module: Identity
Decision: Split the single "role" idea into two columns: `role` (member or admin) for privileges, and `affiliation` (student or alumni) for what the person is. Whether someone may act as a verified student or alumnus is read from `verification_status`.
Rationale: The v1 enum (student, alumni, faculty, admin) forced one value to answer two questions. An admin is also a student or an alumnus, and a new user has no affiliation until they claim one.
Alternatives considered: One enum with combined values (grows combinatorially); a boolean `is_admin` (less extensible than an enum).
Trade-offs accepted: Policies read `verification_status` rather than a single role field.
Source: Design review while writing migration 20261116104143.
Status: Accepted

---

Decision #: D-014
Date: 2026-11-16
Module: Verification
Decision: Every verification table is read-only through the API. All writes, including a user submitting their own claim, go through SECURITY DEFINER functions. One internal function, `private.transition_verification`, is the only code that changes `verification_status`, and it writes the audit event in the same transaction. Legal transitions are defined in one place, `private.is_allowed_transition`.
Rationale: A status change without its audit event, or an audit event without a status change, must be impossible. Direct inserts cannot guarantee that; a single function can.
Alternatives considered: INSERT policies with WITH CHECK on requests plus triggers to move status (logic spread across policies and triggers, harder to test and to explain).
Trade-offs accepted: Each user action in the verification flow needs its own small database function.
Source: Supabase, Row Level Security (security definer functions); PostgreSQL, CREATE FUNCTION.
Status: Accepted. Core implemented in Sprint 1; user-facing and admin-facing functions come in Sprints 3 and 4.

---

Decision #: D-015
Date: 2026-11-16
Module: Audit
Decision: Make `verification_events` append-only with three layers: no UPDATE/DELETE/TRUNCATE privilege for any API role including the service role; a row trigger that rejects every UPDATE and DELETE; a statement trigger that rejects TRUNCATE. The single exception is the foreign-key action that nulls a user reference when an account is deleted.
Rationale: Privileges alone do not stop the table owner or a future privileged function. The trigger makes tampering fail for every role.
Alternatives considered: Privileges only (owner can still edit); a separate audit database (not available on the free tier).
Trade-offs accepted: A database superuser can still disable the trigger; this is stated as a limitation.
Source: PostgreSQL, CREATE TRIGGER.
Status: Accepted. Proven by pgTAP tests 13–18 and 46.

---

Decision #: D-016
Date: 2026-11-16
Module: Testing
Decision: Write pgTAP tests so each assertion is inserted into a temporary table and the file ends with one SELECT of that table, all inside a transaction that is rolled back.
Rationale: The team has no local Docker database, and the hosted SQL endpoint returns only the last result set. This shape lets the same file run through `supabase test db` and through a single SQL call against the hosted database, and it leaves no test data behind.
Alternatives considered: Standard pgTAP with one SELECT per assertion (only the last line is visible through the hosted endpoint); a local Supabase stack in Docker (heavy for the team's hardware and time).
Trade-offs accepted: Tests run against the shared development database rather than an isolated one; fixtures use fixed fictional IDs and every query filters on them.
Source: Supabase, Testing RLS with pgTAP; pgTAP documentation.
Status: Accepted

---

Decision #: D-017
Date: 2026-11-16
Module: Frontend
Decision: Use the system font stack instead of downloaded web fonts, and keep Cache Components and Partial Prefetching enabled as generated by create-next-app 16.4.
Rationale: System fonts cost zero bytes on slow mobile data, which supports the low-bandwidth claim. Cache Components is the framework's current default model; it requires uncached data to sit behind Suspense, which matches the rule that every data view has a loading state and that personalized data is never cached.
Alternatives considered: Geist via next/font (extra download, build-time network dependency); disabling Cache Components (works against framework defaults and documentation).
Trade-offs accepted: Typography varies slightly between devices.
Source: Next.js 16.4 documentation shipped in the package, "Caching" guide.
Status: Accepted

---

Decision #: D-018
Date: 2026-11-23
Module: Mentorship
Decision: Rebuild mentorship to the Master File's model (mentor profiles, weekly availability rules, generated slots, requests, sessions, blind feedback) instead of layering requests on the Sprint 5 "book a slot" design. The Sprint 5 tables, functions and tests were dropped; the hosted database held no data.
Rationale: One model to explain, matching the ER diagram and the booking state machine in the report. The Sprint 5 design was built from an inferred scope before the plan files were in the repository.
Alternatives considered: Keep Sprint 5 and add a request table on top (two overlapping models, harder to defend); keep Sprint 5 as is (does not match the plan's accept/decline flow).
Trade-offs accepted: About a day of Sprint 5 work discarded; the mistake is recorded in the Dev Journal.
Source: IIUC_Connect_Master_File_v2; docs/superpowers/specs/2026-11-23-mentorship-design.md.
Status: Accepted

---

Decision #: D-019
Date: 2026-11-23
Module: Mentorship, authorization
Decision: Member writes use column grants, RLS and triggers, not public RPC functions. Effects across tables (accepting a request creates the session and books the slot) run in SECURITY DEFINER triggers in the private schema. Policy checks that would make two tables' policies reference each other go through a SECURITY DEFINER helper (private.is_slot_requester, migration 009b).
Rationale: A trigger cannot be bypassed by a direct table write. Postgres reports any cycle between two tables' policies as "infinite recursion", even for different commands; a definer function is not expanded into the outer query, which breaks the cycle. Found by the pgTAP run, not by reading.
Alternatives considered: Public RPCs as D-014 asks (a direct table write would skip the rules unless every grant is also removed); a view for slot visibility (adds a second place to keep in step).
Trade-offs accepted: Deviates from the letter of D-014. Logic lives in triggers, so errors surface as database codes (54000 limit, 22023 not possible, 42501 not allowed, 23505 duplicate) that the Server Actions translate to plain messages.
Source: PostgreSQL, CREATE POLICY and CREATE TRIGGER; Supabase, Row Level Security.
Status: Accepted. Proven by pgTAP file 005 (97 assertions) and e2e/mentorship.py (25 checks).

---

Decision #: D-020
Date: 2026-11-23
Module: Mentorship, jobs
Decision: pg_cron inside the database runs request expiry (every 15 minutes) and nightly slot generation (20:00 UTC, which is 02:00 Bangladesh time). No external scheduler.
Rationale: Free tier, no extra service, and the jobs call the same functions the tests exercise. Vercel's free cron is limited to daily runs, which is too coarse for a 72-hour expiry shown to users.
Alternatives considered: Vercel cron (daily only on the free plan); Supabase Edge Function on a schedule (a second runtime to deploy and secure).
Trade-offs accepted: The jobs are only proven by calling their functions; waiting for the schedule to fire was not done. pg_cron must exist on the local test stack too (the migration creates it).
Source: Supabase, pg_cron documentation.
Status: Accepted

---

Decision #: D-021
Date: 2026-11-23
Module: Authentication
Decision: Password sign-up and sign-in is what was built in Sprint 2, in place of the email one-time-code flow the Master File describes.
Rationale: Passwords work with Supabase's built-in email and need no project sender to test; the OTP flow depends on the project Gmail sender (D-010), which is not set up.
Alternatives considered: Email OTP as planned (blocked on the sender); both (more surface to secure and test before the freeze).
Trade-offs accepted: Deviates from the Master File without a prior decision, so this is logged late. Password reset exists and is tested; OTP does not.
Source: Master File v2.1, authentication section.
Status: Proposed. The supervisor and team should confirm or ask for OTP.

---

Decision #: D-022
Date: 2026-11-24
Module: Jobs
Decision: Applications are made inside the app, as a short message to the poster, instead of a link to an external site. Only verified graduates post (at most 10 active jobs); any verified member except the poster applies once per job (at most 20 live applications). The poster sees the applicant's name and message and can shortlist or reject; the applicant can withdraw. This first version has no editing of a posted job, no search or filters, and no notifications.
Rationale: The Master File's RLS matrix defines job_applications with statuses and poster-only visibility, and "post, apply, track" has nothing to track if applying happens elsewhere. Editing, search and notifications are the first things to drop under the freeze on 29 Nov; the board is a flat list of the 50 newest jobs.
Alternatives considered: An external apply link only (nothing to track, no cross-user rules to prove); editing and filters now (time that the Must items still need).
Trade-offs accepted: A poster gets no contact details, only the applicant's name and message; a poster who made a typo must close and repost. Applicants with a private profile show to the poster as "A verified member".
Source: IIUC_Connect_Master_File_v2, sections 6 and 8.
Status: Accepted. Proven by pgTAP file 006 (57 assertions) and e2e/jobs.py (22 checks).

---

Decision #: D-023
Date: 2026-11-24
Module: Notifications
Decision: Build in-app notifications first. A notification is a row made by a database trigger that holds only a kind and an in-app path; the app maps the kind to one fixed sentence. Members read, mark read and delete their own rows and cannot create any. No per-member preferences, no email, and no reminders in this version.
Rationale: Email from the app needs the project sender in the server's environment, which the owner has not set up; Supabase's SMTP setting only covers auth emails. A row with no names or free text cannot leak anything a member typed, and the fixed sentences are testable in one unit test. Preferences have nothing to switch off until email exists.
Alternatives considered: Email first (blocked on the sender); rows carrying a title and body (a place for personal data to leak, and a second copy of the wording to keep in step); a notification_preferences table now (nothing uses it yet).
Trade-offs accepted: A member must open the app to see events. Notifications say "Someone applied to your job", not who; the name is on the job page.
Source: IIUC_Connect_Master_File_v2, sections 7 and 8 (notifications and notification_preferences are in the plan; the preferences table is deferred).
Status: Accepted. Proven by pgTAP file 007 (27 assertions) and e2e/notifications.py (17 checks).

---

Decision #: D-024
Date: 2026-11-24
Module: PWA
Decision: Make the app installable with a web manifest and icons, and do not add a service worker. There is no offline mode and no cached pages.
Rationale: The Master File asks for an installable PWA. A service worker that caches pages would keep signed-in content on a shared or lost phone after the member signs out, which conflicts with the privacy rules the project is built on. Installability on current mobile browsers does not depend on a service worker.
Alternatives considered: A service worker caching static assets only (a small speed gain on repeat visits, more code to secure and to invalidate before the freeze); a full offline shell (needs a policy for what is safe to cache, no time).
Trade-offs accepted: The installed app needs a connection and loads like the website. The claim "works on low bandwidth" rests on small pages and system fonts (D-017), not on caching, and must be measured separately.
Source: MDN, Web app manifest; web.dev, Installation criteria. To be checked again against current browser behaviour before the report cites it.
Status: Accepted. The manifest is unit-tested; an actual install on a phone is not yet tested.

---

Decision #: D-025
Date: 2026-11-25
Module: Jobs
Decision: Let an applicant attach one optional PDF CV to each application, and let the poster open the applicant's profile from the application list. The CV is a file in a new private bucket, `application-cvs` (PDF only, 2 MB), at `{applicant_id}/{application_id}.pdf`. Only the applicant and the poster of that job can open it, through signed links that expire in 60 seconds. Admins cannot open CVs. Access ends when the application is withdrawn or deleted. The daily purge route also deletes CV files of withdrawn or deleted applications and files with no application. Profiles gain optional https-only `portfolio_url` and `github_url` fields. A private profile is not opened to a poster; the apply form warns the applicant instead.
Rationale: The owner pointed out that different jobs call for different CVs and people tailor them per application, so a profile link alone does not replace a CV. The CV therefore belongs to the application, not the profile. It contains phone numbers and addresses, so access is limited to the two people who need it. The upload and signed-link code already exist for verification documents.
Alternatives considered: A CV link field only (half a day, but the poster often cannot open a private Drive link); a CV saved once on the profile (cannot be tailored); keeping the message-only application (the gap the owner raised).
Trade-offs accepted: About two days of the four before the freeze. Email notifications and the performance measurement move to after the freeze. Admins cannot see a CV even to moderate. A CV cannot be replaced; the applicant withdraws and applies again. Files are removed only once the server has the service key and the cron secret (owner-only items).
Source: Master File v2.1 sections 4 and 8 (jobs: post, apply, track; job_applications visible to the poster). The CV is an addition to the plan; the Master File does not mention it.
Status: Accepted by the owner on 25 Nov (admins cannot read CVs; a CV is optional; one PDF per application) and built the same day. Proven by pgTAP file 008 (46 assertions) with a negative control, 27 new unit tests and e2e/jobs.py (44 checks); see docs/evidence/2026-11-25_job_cv_checks.txt. Not yet proven: the cleanup route deleting a real file, which needs the service key and cron secret (owner-only).

---

Decision #: D-026
Date: 2026-11-25
Module: Process
Decision: Update `Decision_Log.md`, `Build_State.md` and `Dev_Journal.md` at the end of every working session, not after every decision. A choice that departs from the Master File is also added to its new "Amendments since v2.1" section in the same session. Screenshots for the report are taken in one pass after the last interface changes, at 375 px and desktop width. Test outputs keep being saved in `docs/evidence/` every session.
Rationale: The owner noted that the interface is not the focus and will still change, so screenshots taken now would not match the final screens. Logging once per session keeps the record complete without interrupting the build. A Master File that contradicts the code is a risk in the defense, so deviations must be visible in one place.
Alternatives considered: Logging each decision as made (more interruptions for the same content); screenshots after every screen (many would be replaced); leaving deviations only in the Decision Log (the Master File would still read as current).
Trade-offs accepted: A decision made early in a session can wait hours for its entry. The screenshot pass is a single larger task near the freeze, so it must be put in the plan.
Source: Report_Plan.md, evidence rules 1 to 5; CLAUDE.md, "How to work".
Status: Accepted. The Report Plan's evidence rule 2 (screenshots the day a screen is finished) is replaced by this entry.

---

Decision #: D-027
Date: 2026-11-25
Module: Process
Decision: Stop using one branch per sprint. The stacked branches `sprint-2-auth` to `sprint-7-job-cv` (42 commits, one open pull request) are merged into `main` once, with a merge commit. From then on work happens on `main`, which Vercel deploys to the stable address `iiuc-connect.vercel.app`; a short-lived branch is used only for something risky. Each push is preceded by lint, typecheck and the unit tests, and CI runs on every push to `main`.
Rationale: The owner will do almost all of the coding, so branches and reviews add ceremony without a second reader. Branch previews change address with every branch, so a tester's link and Supabase's Site URL would need updating each sprint; `main` gives one fixed address. A merge commit keeps the 42 commits, which Appendix G and the planned-versus-actual chart depend on.
Alternatives considered: Keep a branch per sprint (a moving address for testers, a Site URL to edit each time); squash merge (one commit, the history the report cites is lost); a long-lived `develop` branch (a second deploy target with nobody to review into it); rebase merge (rewrites every commit hash, so the references in the evidence files and journal would no longer match).
Trade-offs accepted: A broken push now reaches the tester's address, so the checks must be run first and CI watched. No pre-merge review by a second person (the supervisor and Minhajul can still review the repository). The old rule "do not merge to main without the user saying so" is replaced by the user's instruction of 25 Nov.
Source: CLAUDE.md "Mechanics"; Vercel's documentation on production and preview deployments; the owner's decision in chat on 25 Nov 2026.
Status: Accepted by the owner on 25 Nov ("do whats best practice"). The merge itself is recorded in Build_State and the journal.

---

Decision #: D-028
Date: 2026-11-25
Module: Hosting
Decision: Run the Vercel server functions in Singapore (`sin1`) by adding `vercel.json` with `"regions": ["sin1"]`, next to the Supabase project (Singapore, D-016), instead of Vercel's default US East (`iad1`).
Rationale: The app's pages query Supabase from the server, so the distance between the function and the database is paid on every query. Measured with a throwaway route on two previews of the same code (15 samples per region, no sign-in): median round trip 799 ms from `iad1` against 37 ms from `sin1`, about 21 times lower. Singapore is also closer to users in Bangladesh than Virginia is.
Alternatives considered: Leave the default and accept roughly 0.8 s per query (a signed-in page that waits for several queries in turn would pay it each time); move the Supabase project to the US (the data and the users are in Bangladesh, and the project holds data and policies that would have to be recreated); a second region as well (not on the free plan).
Trade-offs accepted: Visitors outside Asia get slower pages, which does not matter for an IIUC audience. A free plan allows one function region, so this ties the hosting to the database region; moving the database later means changing this file too. The page-level saving is smaller than 21 times because pages also render and ship JavaScript, and it has not been measured on a signed-in page (that needs a signed-in browser session).
Source: `docs/evidence/2026-11-25_performance_checks.txt`; Vercel documentation on function regions.
Status: Accepted and applied on 25 Nov (commit ae0db18). The live address was checked from outside after the deploy (see the evidence file).

---

Decision #: D-029
Date: 2026-11-25
Module: Search
Decision: Replace the directory's substring search with the ranked, typo-tolerant search the Master File promised (6.4, thesis claim 3). A weighted `search_vector` on `profiles` (name A; job title, headline, skills B; company, department, place, industry, batch C; bio D) and one SQL function, `public.search_members()`, which runs as the caller (SECURITY INVOKER) so Row Level Security applies. Every query word must match a word of the profile exactly, as a word start, or, for words of four letters or more, within 1 edit (4 to 5 letters) or 2 edits (6 or more). Each word scores the weight of the best field it matches times 1.0 (exact), 0.9 (prefix) or 0.8 (typo); rank is the sum plus 0.3 times the similarity to the name. A query with nothing searchable in it matches nobody; a blank one lists everyone. The old ILIKE query and its helpers are deleted.
Rationale: The built search matched substrings and ordered results A to Z, with no weighting, ranking or typo tolerance, so claim 3 described something the code did not do (found when reviewing the plan against the code on 25 Nov; the deviation had not been logged). The owner chose to make the code match the claim ("go for option 1").
Alternatives considered: Keep the substring search and rewrite claim 3 and 6.4 to describe it (about an hour, honest, but a weaker claim); trigram similarity for typos (tried first and rejected: "xylophone" scored 0.40 against "grameenphone" through the shared "phone" while a real typo, "rahmin" for "rahim", scored 0.43, so no threshold separates them); `ts_rank_cd` for ranking (it gave a misspelt word no weight, so a skill match and a bio mention tied); a dedicated search engine (Typesense, already ruled out in the Master File for cost).
Trade-offs accepted: The search scans every visible profile and uses no index, so latency grows linearly with membership: server-side p95 13 ms at 200 members, 109 ms at 2,000 and 274 ms at 5,000 (old search: 1 to 6 ms). That is fine for a pilot and would be about half a second at 10,000 (extrapolated, not measured). Upgrade path: a GIN index on `search_vector` and a trigram shortlist before the edit-distance check. The trigram index on `search_text` is no longer used by the directory (the column stays: tests and an API check read it); drop it if it matters. The extension `fuzzystrmatch` is now required. Relevance was judged on synthetic data against rules I wrote, so it shows the search does what it is designed to do, not that members find it better; UAT tests that.
Source: Master File v2.1 6.4 and section 9 claim 3; PostgreSQL documentation on text search (`tsvector`, weights) and `fuzzystrmatch` (`levenshtein_less_equal`).
Status: Accepted by the owner on 25 Nov. Proven by pgTAP file 009 (35 assertions, clean fixture), the evaluation in `docs/evidence/2026-11-25_search_checks.txt` (20 queries, 2,000 members: normalised P@10 1.000 against 0.914 for plain queries and 1.000 against 0.000 for typos) and `e2e/search.py` (20 checks in a browser). Not run: `e2e/directory.py` (needs its own empty world), pgTAP 009 in CI (runs on push).

---

Decision #: D-030
Date: 2026-11-25
Module: Evaluation (UAT)
Decision: Run the user test on pre-made, already verified accounts (plus one unverified account per participant for the verification task only), not on sign-up by the participant. Tasks are written as plain-word cards and scored 0/1/2 with a stopwatch; usability is the 10-item SUS. The kit is `docs/uat/` (script, task cards, observer sheet, SUS, consent form, results sheet, `sus_score.py`).
Rationale: Master File section 10 asks for task completion, time on task and SUS with 10 participants. Sign-up needs a confirmation email whose link still points at localhost until the Supabase Site URL is set, and a participant's real password must never be typed into a test. Pre-made accounts also keep a 35 to 40 minute session on the product tasks instead of on email delivery.
Alternatives considered: Let participants sign up with their own email (more realistic for RQ4, but blocked by the Site URL and exposes real passwords and mailboxes); a moderated-only think-aloud with no scoring (richer, but gives no numbers for Chapter 6).
Trade-offs accepted: Sign-up and email confirmation are not part of what the ten people test, so claims about onboarding usability are limited to the verification-claim task. Ten authors-recruited participants and builder-observers bias the result; the report must say so.
Source: Master File v2.1 section 10 and 11; Brooke (1996) for the SUS items and scoring.
Status: Proposed. Kit drafted 25 Nov; the consent wording, retention period, and any ethics sign-off wait on the supervisor. `sus_score.py` passed its self-check and a sample run on invented rows; nothing has been run with real participants. Changed 4 December 2026 (owner): two events tasks for everyone (E1 join, E2 organise), about 50 minutes instead of 40, made-up claim details on the card for task V, CSE participants only, and no department recorded. The consent form changed with it, so the supervisor must see the new text.

---

Decision #: D-031
Date: 2026-11-25
Module: Frontend
Decision: Redesign the whole frontend before the 29 Nov freeze: a design-token layer from the IIUC crest (green `#0f5132`, maroon `#7f0218`, navy `#0f0165`), Plus Jakarta Sans through `next/font`, a shared `components/ui` and `components/shell` library, an app shell (desktop top bar, mobile bottom tab bar), and every page rebuilt from those pieces, with the crest and the owner's campus photo. No behaviour, schema or route changes; no new filters; no photo upload; initials avatars.
Rationale: The owner compared the app with dunite.app and judged ours "not even 5%" of it. Reading the code confirmed why: a 672 px column, nine colours, no components, no icons, no imagery, and a home page that still said search and mentorship were "not open yet".
Alternatives considered: Restyle only the core screens (the earlier recommendation, superseded when the owner asked for a complete frontend); landing page only; a component library such as shadcn/ui (extra dependencies, still needs our layout); page-by-page Tailwind without a shared layer (inconsistent and slower).
Trade-offs accepted: About three days of work inside the freeze window, so the testing time is one day; the redesign must finish before UAT starts on 30 Nov. If time runs out the cut order is admin, verify, session forms, notifications, profile (shell and tokens only). The earlier "green + gold" palette was dropped after the crest showed maroon and navy. A web font adds weight; it is dropped if signed-in LCP on Slow 4G exceeds 2.2 s (was 1.8 s).
Source: `docs/superpowers/specs/2026-11-25-frontend-redesign-design.md`, `docs/superpowers/plans/2026-11-25-frontend-redesign.md`; dunite.app as the owner's reference.
Status: Accepted by the owner on 25 Nov ("Approved, start"). Final token values are confirmed in the Phase 0 review gate.

---

Decision #: D-032
Date: 2026-11-26
Module: Frontend
Decision: Apply design "C, editorial portraits" across the app: big navy headings, a navy-ruled header with a maroon underline on the active page, an underline search line with pill filters, members as large initials "portrait" tiles with one deeply rounded corner and an "Open to mentor" marker, a profile with a portrait and a navy booking block, a dashboard with a split campus-photo hero, real counts and "Mentors with open times", and jobs as editorial rows. Colours unchanged.
Rationale: The owner judged the browse-grid layout still basic next to dunite.app and asked to choose from previews before more changes. Three previews were built (`docs/design/previews/redesign-previews.html`); the owner chose C.
Alternatives considered: A, campus banner (closest to the existing layout, lowest risk; recommended to the owner); B, navy sidebar portal; keeping the D-031 browse grid with its filter rail.
Trade-offs accepted: Fewer people fit on one screen; the large initials depend on names alone (no photos). The filter rail of D-031 is gone. The dashboard now runs more read-only queries (search, jobs, mentor count, open slots, mentor profiles), all under Row Level Security; signed-in speed has not been re-measured.
Source: `docs/design/previews/redesign-previews.html`; owner's choice on 26 Nov ("c").
Status: Accepted and merged to `main` at `b95a687` on 26 Nov.

---

Decision #: D-033
Date: 2026-11-27
Module: Notifications
Decision: Implement email notifications with a Vercel Cron route (`/api/cron/send-notifications`, every 5 min) using raw `fetch` to Resend's REST API — no new npm dependency. The route queries `public.notifications` for rows where `emailed_at IS NULL` and `created_at` is within the last 24 hours, fetches recipient emails from `auth.users` via the service-role key, calls Resend, and sets `emailed_at` on success. The 9 message texts reuse the same strings as `lib/notifications/text.ts`.
Rationale: DB triggers create notification rows but cannot call external APIs. Options were (a) hook into every Server Action, (b) a Supabase Edge Function, or (c) a Next.js cron. Option (c) is the least invasive: it uses infrastructure already in place (cron, service key, the same CRON_SECRET guard), and the 5-minute delivery lag is acceptable. Free tier (Resend: 100 emails/day, 3 000/month) covers thesis-scale usage.
Alternatives considered: Hooking email sends directly into Server Actions (requires spreading email logic across every mutation path, and misses events triggered by DB-side jobs like slot expiry); Supabase Edge Function (requires a separate Deno environment and deploy step).
Trade-offs accepted: Up to 5-minute email delay. Emails are skipped for events older than 24 hours if the cron was down. `listUsers()` fetches a single page of 50 users — sufficient for thesis scale; would need pagination at higher membership.
Status: Accepted. Needs `RESEND_API_KEY` and `NOTIFICATIONS_FROM` on Vercel to activate.

---

Decision #: D-034
Date: 2026-11-27
Module: Frontend, landing page
Decision: Replace the search-box photo hero with a scrolling globe: the headline over a faint turning globe and the campus photo, then a section where the globe moves to the bottom right and can be dragged. The public navbar gathers into a rounded glass bar on scroll. The globe is drawn on a 2D canvas (`lib/landing/globe.ts`) with no new dependency. No member counts or statistics appear, and the city dots are labelled illustrative. Four landing-page greens were added to the theme (forest, forest-deep, leaf, leaf-light).
Rationale: The owner chose this from design previews (option C plus D, campus photo behind the globe), asked for the motion, and chose "no figures" when told that the previews' numbers and locations were invented and could be challenged.
Alternatives considered: Real counts from a new public database function (more work and risk two days before the freeze, and demo data would inflate them); campus photo in front of the globe; globe beside the headline; a 3D library.
Trade-offs accepted: The landing-page search box (D-031) is gone, so search starts from the directory. The continent outlines are coarse and decorative. The page animates continuously, so there is a Pause button, and visitors who ask for reduced motion get a still globe with a Play button and no scroll animation. About 1 frame in 20 was dropped while scrolling on the development laptop's integrated graphics. The new greens are not in `scripts/contrast.py`; contrast was checked with axe only.
Source: Design canvas "IIUC Connect Glass Scroll", option A; `docs/evidence/2026-11-27_landing_globe_checks.txt`; screenshots `docs/evidence/ui/landing-globe-*.png`.
Status: Accepted by the owner on 27 Nov; built, not yet pushed. The reduced-motion clause is replaced by D-036.

---

Decision #: D-035
Date: 2026-11-27 (written up 2026-12-01)
Module: Frontend, whole app
Decision: Apply the landing page's forest palette to every page as one dark theme, with glass-style cards, replacing the light and dark IIUC palette of D-031. The crest keeps its own colours in the logo.
Rationale: The owner asked for the whole app to match the new landing page.
Alternatives considered: Keep the new look on the landing page only (D-034).
Trade-offs accepted: There is no light theme. Every page changed after the signed-in browser scripts last ran, so they need re-running.
Source: `app/globals.css`, `scripts/contrast.py`, `e2e/ui_audit.py`.
Status: Requested by the owner; built, not yet pushed.

---

Decision #: D-036
Date: 2026-12-01
Module: Frontend, landing page, accessibility
Decision: The globe spins by default for every visitor, including those who ask for reduced motion. "Pause motion" stops it. Replaces the reduced-motion clause of D-034.
Rationale: The owner's laptop has Windows animation effects off, so under D-034 the globe never moved there. Asked on 1 Dec to choose, the owner kept the spin.
Alternatives considered: A still globe with a Play button under reduced motion (D-034, recommended by Claude as the closer match to the visitor's setting).
Trade-offs accepted: The page does not honour the reduced-motion preference for the globe. The Pause button covers WCAG 2.2.2 (pause moving content), but a visitor sensitive to motion has to find and press it. An examiner may question this.
Source: `components/landing/globe-hero.tsx`, `e2e/landing.py`.
Status: Accepted by the owner on 1 Dec; built, not yet pushed.

---

Decision #: D-037
Date: 2026-12-01
Module: Notifications, deployment
Decision: Run the email notification cron once a day (03:00 UTC) instead of every 5 minutes (D-033). Look back two days and send at most 100 per run.
Rationale: Vercel's Hobby plan allows only daily cron jobs and rejected every deployment carrying the 5-minute schedule, including production at `eda46f7`.
Alternatives considered: Supabase pg_cron calling the route every 5 minutes (free, but needs the cron secret stored in the database and new setup four days before the pre-defense); Vercel Pro (paid, against the free-tier rule); removing the email job.
Trade-offs accepted: Email can arrive about a day late. In-app notifications are unaffected. More than 100 notifications a day would be delayed or dropped.
Source: `vercel.json`, `app/api/cron/send-notifications/route.ts`; Vercel deployments `dpl_8vnSViTkdSBYkLzKcTqpaqAnSzWp` and `dpl_5ieDg8JNtGggfgC37Up4iB9BxNmY`.
Status: Made by Claude to unblock deployment; the owner may revise it.

---

Decision #: D-038
Date: 2026-12-02
Module: Frontend, whole site, motion
Decision: One motion system for the whole site, built with CSS and about 250 lines of observers (`components/motion/primitives.tsx`), no animation library. Landing sections below the globe: a route that draws itself between the three steps as you scroll and lights each step; a typo search and a slot booking that play once on arrival (`components/landing/demos.tsx`); a three-tile bento with live models of jobs, notifications and privacy; sections that arrive from different directions; a parallax dot grid and drifting glow. App: a short staggered entrance on every signed-in and account page (`template.tsx`), a sliding pill under the active top-nav link, a tab-bar indicator, a pointer spotlight on interactive cards, button press, sheen and arrow lean, a focus glow on fields, a ringing bell, and dashboard counts that count up. The globe hero and globe section are unchanged.
Rationale: The owner asked on 2 Dec for the later sections and the app to match the landing page's quality. Most users are on phones over slow data (PRODUCT.md), so motion is CSS transform, opacity and filter only, routine motion stays under about 350 ms, and nothing loops offscreen.
Alternatives considered: Motion or GSAP (a dependency for what CSS expresses; none installed); scroll hijacking and pinned sections (against the brief and bad on phones); magnetic buttons and a custom cursor (only the hero buttons would qualify, and the hero was to stay untouched); a closing sign-up banner (the 26 Nov logic fix chose one sign-up link on the landing page); counters on the landing page (D-034 chose no figures).
Trade-offs accepted: About 8 KB more client script on the landing page. Reveal hides below-the-fold content briefly by script, so a failed script leaves content visible but a slow one delays it. Reduced motion shows every finished state at once. The landing demos use illustrative names and jobs. The impeccable motion reviewer was not run.
Source: `components/motion/primitives.tsx`, `components/landing/demos.tsx`, `app/globals.css` (motion system block), `docs/evidence/2026-12-02_motion_checks.txt`, `docs/evidence/ui/motion-*.png`.
Status: Built on `redesign/motion`; not pushed, not merged.

---

Decision #: D-039
Date: 2026-12-02
Module: Frontend, landing page, motion
Decision: "How it works" is a pinned section (`PinnedScene`): it is 260 viewport heights taller than the screen and its content sits in a sticky stage, so scrolling does not move it; it fills the green route from step 1 to 3 and the page moves on only after step 3 is lit. On phones only the current step shows its text. A route (`RouteLink`) draws between the later sections with a glowing dot riding its end; headings arrive word by word (`Headline`); panels lean toward the mouse (`Tilt`); the three landing demos became real controls (a search box over five illustrative people, clickable time slots, a visibility choice). Native scrolling is untouched; reduced motion removes the pin and shows finished states.
Rationale: The owner asked on 2 Dec that the section hold still while the steps are covered, and that the rest of the page move and respond like the globe does.
Alternatives considered: Hijacking the wheel or snapping (rejected: breaks keyboard, trackpad and phone scrolling); a pinned library such as GSAP ScrollTrigger (a dependency for what sticky positioning does).
Trade-offs accepted: The pinned stretch adds about 2.6 screens of scrolling before the next section. The demos' names, roles and times are illustrative and labelled so. `overflow: hidden` must not be used on ancestors of the pinned stage (`overflow: clip` instead), or sticky stops working.
Source: `components/motion/primitives.tsx`, `components/landing/demos.tsx`, `components/landing/route-link.tsx`, `app/globals.css`, `docs/evidence/2026-12-02_content_motion_checks.txt`.
Status: Built on `redesign/content`; not pushed, not merged.

---

Decision #: D-040
Date: 2026-12-02
Module: Frontend, content of every page
Decision: Fill the thin pages after a page-by-page critique (26 of 40 on Nielsen's heuristics; help and documentation scored 1). New: `/about`, `/help` (FAQ in native `<details>`, shared with a short list on the landing page), `/privacy`, a 404 page and an error page, and a footer linking them. Landing: who it is for, why the check can be trusted, questions answered in place. Signed in: the dashboard greets by name instead of announcing verification, and gains upcoming sessions, profile strength and latest updates; the profile gets a strength meter with the reason for each missing field and cards for visibility, verification and sessions; the member page gets an at-a-glance card, what a mentor can help with and more members from the same department; the job list gets a type filter and a how-to-apply panel, the job page facts and other open jobs; the directory gets example searches and a how-search-works note; sessions gets a four-step explainer; notifications' empty state shows what will arrive; verify says what to have ready and what to do next; sign-up says what happens next; admin gets a review checklist.
Rationale: The owner said the pages felt empty and the layouts uninteresting. Research on alumni platforms (directory, jobs, mentorship, profile-completeness prompts, stating who can see what) fitted the product; the rest came from what the code enforces.
Alternatives considered: Invented statistics, testimonials and member counts (refused: PRODUCT.md and D-034); naming the authors and supervisor on the public site (left out; the owner can add them); stating that documents are deleted 30 days after a decision (left out: the purge job has not been confirmed running).
Trade-offs accepted: The "not an official service of the university" statement and the privacy summary are Claude's wording of facts in the Master File and code, not reviewed by the supervisor; the privacy page says it is not a formal policy. There is still no self-service account deletion, and the page says so.
Source: `app/about`, `app/help`, `app/privacy`, `app/not-found.tsx`, `app/error.tsx`, `components/content/faq-data.tsx`, the page files listed above, `docs/evidence/2026-12-02_content_motion_checks.txt`.
Status: Built on `redesign/content`; not pushed, not merged.

---

Decision #: D-041
Date: 2026-12-02
Module: Frontend, landing page, accessibility
Decision: Remove the "Pause motion" button and the hero's "See the globe" link. The globe, its glows and the other landing motion run with no visible control to stop them. The globe still stops while it is off screen, being dragged, or resting on a city.
Rationale: The owner said on 2 Dec the two buttons "make no sense": the pause control read as clutter and "See the globe" duplicated what scrolling already does.
Alternatives considered: Keep Pause but hide it until focused (still a control the owner did not want); honour the reduced-motion setting again with a still globe (reverses D-036, which the owner chose twice because Windows animation effects are off on their laptop).
Trade-offs accepted: D-036 relied on the Pause button to meet WCAG 2.2.2 (a way to stop moving content that lasts over five seconds) while ignoring prefers-reduced-motion. With the button gone the globe and the background glows cannot be stopped by a visitor, so that criterion is no longer met on the landing page, and a visitor who asked for reduced motion still gets a spinning globe. A supervisor or examiner reviewing accessibility may raise it; the cheapest repair is to restore either the button or the reduced-motion rule.
Source: `components/landing/globe-hero.tsx`, `app/page.tsx`, `e2e/landing.py`.
Status: Accepted by the owner on 2 Dec.

---

Decision #: D-042
Date: 2026-12-02
Module: Frontend, wording of every page
Decision: A sense and ambiguity check of the visible text of every page in every state reachable with the test accounts (about 50 views: signed out, unverified, verified student, graduate mentor, graduate poster, admin; empty, no-result and gated states). Fixed: "checked against IIUC records" (an admin checks the document a member sends, not a university record) said in four places; "alumni", "alumnus", "graduate" and the "Alumni" badge now all say graduate; the public header said "Mentors" where the app says "Sessions"; "Book 30 minutes" when sessions are 15, 20 or 30; "taking requests" now says mentors; an unsupported "most people" on the 404 page; "recorded for good" (ambiguous); "puts the three together" (no referent); a dashboard line telling graduates to "ask someone who has been there"; the sessions page and its explainer speaking only to students; a rating scale with no meaning; two different "About you" fields; the profile and dashboard counting 10 and 6 profile fields in different words (now one shared definition); "Add a short about" and similar fragments; certificate-only wording where transcripts are also accepted; "poster" for the graduate who posted a job; a duplicate "no members match" message; a search demo that announced "No match" for an empty box and a button whose accessible name held both of its labels.
Rationale: The owner asked for a full sense and ambiguity check on every page.
Alternatives considered: Rewording the hero headline "Connect with IIUC alumni." to "graduates" (left as the owner-approved brand headline; the paragraph under it says students and graduates).
Trade-offs accepted: Not reviewed: the reset-password page with a valid token, emails sent by Supabase, and error messages that appear only after a failed action. The landing page's claim that student IDs and documents are never shown to other members rests on the same database rules as D-040 and was not re-tested.
Source: `docs/evidence/2026-12-02_sense_check_runs.txt`; `lib/profile/strength.ts` and the page files.
Status: Built on `redesign/content`; not pushed, not merged.

---

Decision #: D-043
Date: 2026-12-02
Module: Frontend, whole site, accessibility
Decision: The site no longer follows the OS "reduce motion" setting. The pinned "How it works" scene, scroll reveals, count-ups, demos' autoplay, header glass easing and the landing track length behave the same for every visitor. The two reduced-motion CSS blocks, the `motion-reduce:` classes and the reduced-motion branches in `components/motion/primitives.tsx` and `site-header.tsx` are switched off (`useReducedMotion` always returns false). On phones the globe's resting place in the globe section moved from the right edge to near the centre.
Rationale: The owner's laptop has Windows animation effects off, so every desktop browser reported reduced motion: the designs showed in their finished state and nothing moved, while the phone (setting on) ran everything. Measured on 2 Dec: the browser pane reported `prefers-reduced-motion: reduce` and the pinned section collapsed to its static state. This extends D-036 and D-041, which already did the same for the globe.
Alternatives considered: Keep honouring the setting and ask the owner to turn Windows animation effects on (correct for accessibility, but visitors on such machines would see the same static site, and the owner chose the opposite twice); honour it only for the loops (not chosen: the owner wants the full motion on desktop).
Trade-offs accepted: Visitors who asked their OS for less motion still get scroll-driven motion, count-ups and autoplay demos with no way to stop them (WCAG 2.3.3 is AAA, 2.2.2 applies to autoplay over 5 seconds). An examiner may question this. The reverse is one line in `primitives.tsx` plus restoring the CSS.
Source: `components/motion/primitives.tsx`, `components/shell/site-header.tsx`, `components/landing/globe-hero.tsx`, `app/globals.css`, `lib/landing/globe.ts`, `e2e/landing.py`.
Status: Built on `main` working tree; checks run: lint, typecheck, 308 unit tests, `e2e/landing.py` 31 of 31 (after updating its reduced-motion check). Not pushed.

---

Decision #: D-044
Date: 2026-12-02
Module: Directory search (fixes D-029)
Decision: Two fixes to `search_members()`. (1) A pair of neighbouring letters swapped counts as one edit, so "bkahs" finds bKash and "dahka" finds Dhaka (plain edit distance counted two and words under six letters were allowed one). (2) A typo now scores 0.35 of its field's weight, not 0.8, so a correct word start in a skill or title (0.45) ranks above a near-miss in a name (0.35): "postgre" put a member named Poster above one whose skills include PostgreSQL.
Rationale: Found on 2 Dec by running about 30 realistic typos against the hosted demo data. The owner asked that a slightly wrong query still show the best match first.
Alternatives considered: Keep 0.8 and raise only the transposition score (leaves the name-over-skill bug); Damerau-Levenshtein in a new function (no extension provides it, and the inline swap test needs no new schema object).
Trade-offs accepted: The margin in the "postgre" case is small (0.45 against 0.44) because a name-similarity bonus of up to 0.3 still applies; lowering the typo factor further would widen it. The D-029 evaluation (P@10, latency) was not re-run after this change, and the transposition check adds work per profile that was not re-timed.
Source: `supabase/migrations/20261202100000_search_typo_fixes.sql`; `supabase/tests/009_search_members.test.sql` (35 to 38 assertions).
Status: Applied to the hosted development database. 38 of 38 pgTAP assertions pass on it with the demo members made private inside a rolled-back transaction (with the demo data visible, 9 count-based assertions fail, as that file expects an empty database). Security advisors: no new findings. Not pushed.

---

Decision #: D-045
Date: 2026-12-02
Module: Directory search (extends D-029 and D-044); Master File section 4 and Chapter 8 ("AI matching")
Decision: The directory also finds members by meaning, in the same search box. Each eligible profile (verified, not "Only me") has a 384-number embedding made by Supabase's own gte-small model, run by an Edge Function `embed` on this project. `search_members_hybrid()` merges the unchanged keyword search with profiles whose embedding is at least 0.8 cosine-similar to the query's. Keyword matches keep their rank; meaning-only matches score at most 0.03, below the weakest keyword match. If the embedding step fails or takes over 2.5 s, the directory falls back to `search_members` and says "Showing word matches only for now." A trigger removes the vector of anyone private or unverified and marks a profile stale when its searchable text changes; the Edge Function writes vectors with the service key the platform gives it, so no new secret is needed.
Rationale: The owner asked for an AI feature and said a free tier is fine now, a paid API later. gte-small is free, keeps member data inside the project (no new privacy disclosure beyond one line on /privacy) and the owner chose it over a hosted API. Embeddings sit behind one Edge Function, so a paid model is a change to that file plus a new column size.
Alternatives considered: Gemini or another hosted embedding API (better and multilingual, but sends every profile and query to a third party and needs a key); a toggle or fallback-only semantic search (less used or no gain on ranking); a daily Vercel cron to refresh stale profiles (would need SUPABASE_SECRET_KEY, which is not set; replaced by a function mode the directory page calls in the background at most every 10 minutes); an HNSW index (not needed at this size).
Deviations from the spec `docs/superpowers/specs/2026-12-02-semantic-search-design.md`: no cron route and no vercel.json change; embedding text is built in SQL from `search_text` plus `bio`; the evaluation used 64 profiles, not 200.
Trade-offs accepted: Scope change after the 29 Nov feature freeze and from the Master File's "future work"; the supervisor's AI-use policy is still unanswered and must be settled before the report describes this. English only. Hybrid results merge at most 50 keyword and 50 meaning rows, so the list is capped at 100 for a typed query (a blank query lists everyone as before). The first search after idle takes about 3 s (cold start), above the 2.5 s timeout, so it falls back to words and the next one works. The threshold of 0.8 was chosen by looking at noise (short and name-like queries pulled in unrelated people at 0.78), not only precision: best precision on the tuning set was at 0.70 to 0.78. Evaluation numbers (synthetic, 20 queries labelled by the author who wrote the profiles): normalised P@10 keyword-only 0.063, hybrid 0.540 on the 10 reported queries at 0.8 (0.600 at 0.78); 0.138 against 0.662 on the 10 tuning queries. Not real members; do not quote as such. A profile embedding refresh after a save is not confirmed in the browser (the `self` mode was called by script and worked; the Server Action path was not tried by hand). The Edge Function rejects batches above 5 profiles (25 hit the free tier's compute limit).
Source: `supabase/migrations/20261202110000_semantic_search.sql`, `supabase/functions/embed/index.ts`, `lib/search/`, `app/(app)/directory/page.tsx`, `app/(app)/profile/actions.ts`, `scripts/embed-backfill.mjs`, `scripts/semantic-eval.mjs`, `docs/evidence/2026-12-02_semantic_search_eval.txt`.
Status: Applied to the hosted development database and the function deployed (version 2). Not pushed. Checked: 14 of 14 pgTAP in `010_semantic_search.test.sql` and 38 of 38 in `009` (demo members hidden inside the rolled-back transaction); unit tests, lint and typecheck; security advisors (only the known leaked-password warning); a signed-in browser check of "lawyer" and "doctor" and of the fallback with the function deliberately unreachable. Not run: `e2e/search.py` (not extended), `e2e/directory.py`, the other signed-in scripts, a production build, a real phone.

---

Decision #: D-046
Date: 2026-12-02
Module: Directory search (tightens D-045)
Decision: Two changes to the semantic part, in migration `20261202130000_semantic_tighten.sql`. (1) A profile with no headline, job title, company, bio or skills gets no embedding and is not marked stale; it gets one when it gains content. (2) `search_members_hybrid` returns at most the 10 closest meaning-only rows. The similarity threshold stays 0.8.
Rationale: On the demo data "teacher" returned 8 people, mostly students and a blank profile: a bare name and department embeds as "a student", which is close to many queries. After the change "teacher" returns 3 and "lawyer" no longer returns a blank profile. Neither change can lower the evaluation's P@10: the blank profiles were never relevant, and meaning-only rows rank below keyword rows, so a cap cannot change the top ten.
Alternatives considered: Raising the threshold to 0.82 (proposed first; rejected because the 2 Dec evaluation showed tuning-set P@10 falling from 0.662 at 0.80 to 0.425 at 0.82); a cutoff relative to the best similarity (would need a new evaluation run, not done).
Trade-offs accepted: Some loose matches remain on a tiny demo set: "teacher" still lists a network engineer and a law student, "telecom engineer" lists a law student, and "bkahs" adds a law student after bKash's Tanvir. These are the model's closeness on short texts, not blank profiles. The evaluation was not re-run after this change (the argument above is by construction, not measurement), and the cap of 10 was not tuned.
Source: `supabase/migrations/20261202130000_semantic_tighten.sql`, `supabase/tests/010_semantic_search.test.sql` (14 to 18 assertions).
Status: Applied to the hosted development database. 18 of 18 pgTAP assertions pass there; a red check showed a blank verified profile kept its vector before the change. Live queries re-run on the demo data with a throwaway account (deleted). Not pushed or committed. Not re-run: `009` (the trigger changed), unit tests (no TypeScript changed), `e2e/search.py`.

---

Decision #: D-047
Date: 2026-12-02
Module: Directory search (tightens D-045 and D-046)
Decision: `search_members_hybrid` measures meaning matches after subtracting the average vector of the profiles the caller can see from both the profile and the query (centred cosine), and keeps a meaning-only row when that score is at least `p_min_centred` (default 0.15). With fewer than 30 visible vectors it keeps the old raw rule (`p_min_similarity`, 0.8). The `embed` function now embeds headline, role, company, industry, skills and bio, not the whole `search_text`. Migration `20261202140000_semantic_centred.sql`; the old six-argument function is dropped and a seven-argument one created.
Rationale: The owner reported that "ai" showed people with no link to it. Measured: every profile sits at 0.78 to 0.84 from any short query, so a fixed floor cannot separate a real match from noise. On the 64 labelled demo profiles (evidence file `docs/evidence/2026-12-02_semantic_centred_eval.txt`) the rows from another field fell from 3.2 to 0.8 per query on the tuning set and from 3.1 to 1.1 on the reported set, and meaning-only rows on the eight noise queries from 3.0 to 0.75 on average, at a cost in recall@10 of 0.725 to 0.563 (tuning) and 0.675 to 0.600 (reported). "ai" now returns the ML engineer and the CSE student by meaning.
Alternatives considered: a raw floor of 0.82 or 0.83 (more recall lost for the same noise); a margin below the best meaning-only score (recall 0.55 for noise 1.3); a z-score over all profiles (better than a raw floor but worse than centring on the noise queries); a floor of 0.12 (recall 0.70 / 0.65, noise 1.7 / 1.9: the gentler option, one default to change); a better or paid embedding model (the real limit here, not done).
Trade-offs accepted: The owner asked for precision over recall, so at 0.15 some real matches are lost: "coder" finds none of the eight software people by meaning, "machine learning" 1 of 8 beyond keyword hits. The noise count is an upper bound because field labels are coarse. The data is synthetic and written by the same person who wrote the queries; the sample is small and has no confidence interval. Changing what is embedded made no measurable difference to the old raw rule on its own (noise 2.60 to 3.20, recall 0.725 to 0.725 on the tuning set); it is kept but is not what fixed the problem. The 30-vector rule is a judgement, not measured. The average is computed per query over every visible vector (a full scan, as before); not re-timed. "ai" still pulls a legal-aid lawyer through the keyword side's prefix match on "aid"; not changed.
Source: `supabase/migrations/20261202140000_semantic_centred.sql`, `supabase/tests/010_semantic_search.test.sql` (signature), `supabase/tests/011_semantic_centred.test.sql` (new, 6 assertions), `supabase/functions/embed/index.ts` (deployed as version 3), `scripts/semantic-eval.mjs`, `types/database.types.ts`.
Status: Applied to the hosted development database. pgTAP 010 18 of 18 and 011 6 of 6 pass there (demo members hidden inside a rolled-back transaction). Security advisors: only the known leaked-password warning. Unit tests (327), lint and typecheck pass. Checked in the browser on localhost: "ai" returns three members. Not pushed. Not run: `009`, `e2e/search.py`, a production build.

---

Decision #: D-048
Date: 2026-12-02
Module: Directory UI; demo data
Decision: The directory search form is a client component (`app/(app)/directory/search-form.tsx`) that navigates inside a transition, so the box, the typed text and the previous results stay on screen while new results load and the button reads "Searching…". Before, the page's Suspense fallback replaced the whole page, form included. Separately, `supabase/demo/demo_data_more.sql` adds 64 labelled members in eight fields (48 alumni, 16 students, fictional employers), 10 mentors with slots, 14 jobs, 13 applications (one shortlisted, one rejected, one withdrawn), 5 mentorship requests (3 pending, 1 accepted with its session, 1 declined) and the notifications those triggers create. `demo_cleanup.sql` removes both demo sets.
Rationale: The owner asked whether the box disappearing during loading was right; it was a defect. The demo data fills every page for testers and gives the search evaluation labelled profiles.
Alternatives considered: keeping the box in the Suspense fallback with an empty value (would lose the typed text); a server form with `useFormStatus` (still unmounts under the fallback).
Trade-offs accepted: Not covered: completed sessions and feedback (past slots are not generated), the events or messages areas (the app has none). Mentorship decisions in the seed script set `request.jwt.claims` inside a do block, because the triggers check `auth.uid()`; that is a seeding technique, not app code. The form change was checked on localhost in the browser pane only, not on a phone or by an e2e script.
Source: `app/(app)/directory/search-form.tsx`, `app/(app)/directory/page.tsx`, `supabase/demo/demo_data_more.sql`, `supabase/demo/demo_cleanup.sql`.
Status: Seed applied to the hosted development database (79 members now visible). Not pushed.

---

Decision #: D-049
Date: 2026-12-03
Module: Motion, site-wide (extends D-038, D-043)
Decision: Scroll-driven values (`--p`, `--draw`) ease toward the scroll position instead of copying it (`lib/ui/approach.ts`, one hook shared by `Scene` and `PinnedScene`). The mouse wheel scrolls as a glide through a small component of our own (`components/motion/smooth-scroll.tsx`); touch, trackpad streams, keyboard, scrollbar, Ctrl+wheel and scrolling boxes stay native. Hover colours, `transition` classes (300 ms, one ease-out), reveals, page entrances and `<details>` open and close are softened. The route between landing sections draws over a longer stretch on the globe's smootherstep curve. Two visual faults in the same place fixed: the dot sat 10px off the end of its line, and the glow under the first route began as a hard horizontal edge.
Rationale: The owner saw the route line play as three frames. Measured: with 100px wheel jumps its progress took the values 0.16, 0.44, 0.75, 1. Chrome smooths the wheel itself unless the OS has animation effects off, which D-043 records for the owner's laptop. The owner then asked for the smoothness of the hero-to-globe transition (which already eased) everywhere.
Alternatives considered: the Lenis library (better tested across devices, but a new dependency and D-038 chose none); only easing the scroll-driven values (the page itself would still jump); CSS `scroll-behavior: smooth` (does not affect the wheel).
Trade-offs accepted: Intercepting the wheel overrides an OS preference and adds about a third of a second of settling, on top of the choice already made in D-043. A precision touchpad that sends steps of 40px or more is glided too. `<details>` glides only in browsers with `::details-content` and `interpolate-size`; others open at once. Keyboard scrolling and in-page anchor jumps are not smoothed.
Source: `lib/ui/approach.ts`, `lib/ui/wheel.ts`, `components/motion/`, `app/globals.css`, `e2e/landing.py`.
Status: Checked on a local production build in headless Chromium (`docs/evidence/2026-12-03_smooth_motion_checks.txt`). Not checked: the owner's laptop, a real touchpad or phone, Firefox, Safari, signed-in pages.

Follow-up to D-049 (2026-12-03): the owner found the route line smooth but fast. It now draws from `--p` 0.05 to 0.8 instead of 0.18 to 0.68, about 1.5 times the scroll distance (measured 760px at 1440x820 and 375x812, 660px at 770x682). The easing rate is unchanged, since lowering it would add lag without slowing the draw per pixel. Going slower still needs a taller gap between sections.

---

Decision #: D-050
Date: 2026-12-03
Module: Visual design, every page (extends D-038, D-043, D-049)
Decision: The landing page's language is applied to all other pages through shared parts: a drifting dot grid and two wandering glows (`components/motion/ambient.tsx`), headings that rise word by word with a short route drawing under them (`components/ui/rising.tsx`), textured initials tiles, an animated empty state, list items that arrive on scroll, staggered facts and chips, lit step connectors on Sessions, a slowly zooming campus photo on the dashboard and account pages, and the scroll-drawn route between sections on About and Privacy. CSS and the existing `Reveal` only; no new library.
Rationale: The owner asked for every page to feel as alive as the landing page and approved this design.
Alternatives considered: redesigning each page by hand (too slow before the pre-defense); an animation library (heavier on phones, reverses D-038); extending pointer tilt to app cards (breaks the rule that cards never move under the pointer).
Trade-offs accepted: Made after the 29 Nov feature freeze, two days before the pre-defense; visual only, no database or server logic changed. More continuous motion widens the accessibility gap recorded in D-041 and D-043: nothing can be paused, and the OS reduced-motion setting is ignored. Items below the fold stay hidden until scrolled to, so printing or full-page capture without scrolling can show gaps.
Source: `components/`, `app/globals.css`, the pages under `app/`, `docs/superpowers/specs/2026-12-03-site-energy-design.md`.
Status: Checked on a local production build (`docs/evidence/2026-12-03_site_energy_checks.txt`). Not checked: real phones, Firefox, Safari, the live site by hand, `e2e/directory.py`, `jobs.py`, `mentorship.py`, `notifications.py`.

---

Decision #: D-051
Date: 2026-12-03
Module: Visual design, every page (changes the shared motif of D-050)
Decision: The one route curve repeated across the site is replaced by a different drawing for each kind of page, at most one per screen: a rising arc (dashboard), linking dots (directory), climbing steps (jobs), two meeting dots (sessions), ripples (notifications), a closing ring (profile), an underline drawn from the far end (member pages), a check (admin), a shield (privacy), a speech bubble (help), a broken route (not found) and orbits (sign-in pages). Empty states drop the line and move their own icon. Titles enter three ways: rising words (app), a side slide (detail pages), a highlighter wipe (reading pages). The landing page keeps its first curve and gains two other shapes; About uses squared connectors; Privacy uses a plain rule. Verification progress lights up to the member's real stage.
Rationale: The owner found the same shape repeated everywhere dull, and twice on sign-up; the design review said a motif used everywhere stops meaning anything.
Alternatives considered: removing the motif from app pages (the review's suggestion; the owner wants them alive); mirroring the one curve per page (still reads as the same thing); an animation library (reverses D-038).
Trade-offs accepted: After the feature freeze, two days before the pre-defense; visual only. More drawings to maintain. The new drawings play once, so they add no looping motion, but the older loops and the ignored reduced-motion setting (D-043) remain.
Source: `components/ui/motif.tsx`, `components/ui/page-header.tsx`, `components/landing/route-link.tsx`, `app/globals.css`, the pages under `app/`.
Status: See `docs/evidence/2026-12-03_motif_variations_checks.txt`.

---

Decision #: D-052
Date: 2026-12-03
Module: Sessions, dashboard, directory search, verification queue, privacy copy (first-priority review findings)
Decision: (1) The Sessions page and the dashboard ask for the viewer's own requests, sessions and feedback instead of relying on row security, which lets an admin read everyone's. (2) Privacy and About say that admins can read applications, session requests and feedback; admin read access is kept. (3) A search where nothing matched the words is labelled "No exact match", with a note that the people shown are only the closest by meaning. (4) Approving a verification takes an opened document and a second step naming the member; the server also refuses an unconfirmed approval. (5) Seven test profiles were set to "Only me" and three test jobs closed on the development database; nothing was deleted.
Rationale: Each was found by the 3 December review; the first two made the screens disagree with the database.
Alternatives considered: removing admin read from the policies (a schema change two days before the pre-defense, and admins need it to deal with abuse); a higher similarity floor for search (on the labelled evaluation 0.20 still returns noise and cuts recall from 0.56 and 0.60 to 0.46 and 0.45; 0.25 cuts it to 0.33); hiding meaning-only results behind a link (would hide the "lawyer finds a law student" behaviour).
Trade-offs accepted: A nonsense search still shows the closest person, now labelled. A search with only meaning matches, such as a synonym, carries the same label. "Opened" is known only to the browser, so it guards against a slip, not against an admin who calls the action directly. Admins still can read other members' rows through the database.
Source: `app/(app)/sessions/page.tsx`, `app/(app)/dashboard/page.tsx`, `app/(app)/directory/page.tsx`, `app/(app)/admin/verifications/`, `lib/search/related.ts`, `lib/verification/decision.ts`.
Status: See `docs/evidence/2026-12-03_review_p1_fixes.txt`. Owner decision, 3 December: keep the label; no higher similarity floor.

---

Decision #: D-053
Date: 2026-12-03
Module: Verification requests, account deletion
Decision: The guard on decided verification requests lets `reviewer_id` be cleared when nothing else in the row changes. Everything else about a decided request stays refused.
Rationale: The foreign key is "on delete set null", and the guard refused that write, so an admin who had decided a claim could not be deleted. The audit log guard already allows the same thing.
Alternatives considered: keeping a copy of the admin's account (blocks deletion); also requiring that the old reviewer no longer exists (stricter, more to reason about; members have no grant on the column).
Trade-offs accepted: The database owner or service role can clear a reviewer without deleting the account. After deletion the claim no longer says who decided it, and neither does the audit event.
Source: `supabase/migrations/20261203100000_reviewer_account_deletion.sql`, `supabase/tests/012_reviewer_deletion.test.sql`. Owner approved applying it to the shared database on 3 December.
Status: Applied. See `docs/evidence/2026-12-03_reviewer_deletion_checks.txt`.

---

Decision #: D-054
Date: 2026-12-03
Module: Schedule, scope, section names
Decision: Owner: "there is no freezer, build build and build, pre defense is now one month later". The feature freeze is lifted and the pre-defense moves about a month (written as early January 2027 until the date is confirmed). Scope widens beyond the Master File: People filters, profile photos, more job fields, Events with RSVP, a shared reporting and moderation module, Community, then messaging. First step, done: the menu and page names are Home (was Dashboard), People (was Directory or Member directory) and Mentoring (was Sessions). Web addresses, file names and the word "session" for a booked meeting are unchanged.
Rationale: Short words a student understands; the phone tab bar already called the first one Home.
Alternatives considered: Network (suggests a connect button that does not exist); Career Hub (too long for a tab); Campus Life (says less than Events); renaming the addresses too (breaks saved links and stored notification links).
Trade-offs accepted: Addresses still read /dashboard, /directory and /sessions. Community was listed as future work and messaging was not planned, so both need moderation work and a report amendment.
Source: `components/shell/`, page titles under `app/`, `e2e/names.py`.
Status: Names done. See `docs/evidence/2026-12-03_section_names_checks.txt`.

---

Decision #: D-055
Date: 2026-12-03
Module: People filters (department, batch, graduation year, location, industry, open to mentor)
Decision: Both search functions take one new optional `p_filters` (jsonb) argument, applied before ranking and before the result caps. A private helper `private.profile_passes` holds the rule: a text filter matches the whole value, ignoring capitals and outer spaces. `directory_filter_options()` offers only values held by verified, listed members other than the caller, under the caller's own row security. The filters are a panel under the search box, live in the address and show as removable chips.
Rationale: The Master File (6.4) lists these filters and only the student and graduate choice existed. One argument keeps both functions short and leaves old callers working.
Alternatives considered: Six separate arguments (long, repeated signatures); filtering in the app after the search (wrong totals and pages); free-text filter boxes (members cannot know the stored spellings).
Trade-offs accepted: Spellings of the same thing ("cse", "Computer Science") stay separate choices. At most 200 choices per list. Words typed in the search box but not yet submitted are dropped when "Apply filters" is pressed. The spec asked for the filters to work without JavaScript: NOT MET. The form is a plain GET form, but with script off no signed-in page body is shown, because it is streamed (seen on /directory and /jobs).
Source: `supabase/migrations/20261203120000_directory_filters.sql`, `supabase/tests/013_directory_filters.test.sql`, `app/(app)/directory/`, `lib/directory/query.ts`, `e2e/filters.py`.
Status: Built. See `docs/evidence/2026-12-03_directory_filters_checks.txt`.

---

Decision #: D-056
Date: 2026-12-03
Module: Section names
Decision: The section called "People" since D-054 is now called "Network". The address stays /directory. Ordinary sentences that use the word "people" are unchanged.
Rationale: The owner said "People" sounds bad. "Network" is the name from the owner's own feature list.
Alternatives considered: Members; Connect (repeats the product name); keeping People. D-054 had set Network aside because it suggests a connect button, which does not exist until messaging is built.
Trade-offs accepted: Until connection requests exist, the name promises slightly more than the page does.
Source: `components/shell/`, page titles under `app/`, `e2e/names.py`.
Status: Done. See `docs/evidence/2026-12-03_directory_filters_checks.txt`.

---

Decision #: D-057
Date: 2026-12-03
Module: Forms
Decision: The member-facing forms get one layout: named groups of fields, labels above controls with hints under the label, two columns only where the values are short, radio buttons shown as full-width choices (the job type is now four of them), one error summary that links to each wrong field, a marked area for dropping files, and the main button below a rule. Only the form components and their styles changed; page files, navigation and headings did not.
Rationale: The owner said the forms and their alignment and layout were not good, approved a design drawn first, and asked that nothing but the forms change.
Alternatives considered: Following the design boards exactly (section titles in a side column, a card with a tinted footer, a Cancel button in the footer, a sticky button on phones, a character counter on the job text). Not done: the pages are at most 768 px wide, they already have their own cards and back links, and the rest meant changing pages or adding behaviour.
Trade-offs accepted: The result is plainer than the boards. Dropping a file needs script; choosing one works without it. The admin decision form, search box and filter panel were not redesigned (dropdowns there get the new arrow).
Source: `app/(app)/field.tsx`, the form components under `app/`, `components/form/`, `app/globals.css`, `e2e/forms.py`.
Status: Done. See `docs/evidence/2026-12-03_forms_checks.txt`.

---

Decision #: D-058
Date: 2026-12-03
Module: Forms
Decision: Added the parts of the approved design that D-057 left out: section titles with a short note beside the fields (above them when narrow), each long form as one card with a darker foot, Cancel on the profile and job forms, a character count on the job description, "Optional" tags, and on phones the buttons of the profile, job and verification forms pinned above the tab bar. Page files changed only as far as this needs: the profile edit, new job and verification pages are wider; the new job page no longer wraps the form in a card; the verification page does not card the claim step; the old cancel link under the profile form and, for graduates, "Back to jobs" under the job form gave way to Cancel.
Rationale: The owner asked for the skipped pieces. This relaxes "change only the forms" for the edits listed.
Alternatives considered: Keeping the page widths (the side column cannot fit in them); a fixed bar on phones (it would show when the form is off screen; a sticky one does not).
Trade-offs accepted: The pinned buttons take about 80 px of a phone screen. The mentoring page's small forms and the sign-in pages are not pinned or restructured. The tag is for the eye; the labels read as before.
Source: `components/form/section.tsx`, `app/(app)/field.tsx`, the form components, three page files, `app/globals.css`, `e2e/forms.py`.
Status: Done. See `docs/evidence/2026-12-03_forms_boards_checks.txt`.

---

Decision #: D-059
Date: 2026-12-03
Module: Testing
Decision: Three test accounts (tmp-forms-1 to 3) are kept and reused, and deleted when real members are onboarded. `e2e/test_accounts.sql` clears their data before a run and hides them after it. Their password is in a file git ignores.
Rationale: The owner pointed out that accounts were being created and deleted over and over.
Alternatives considered: Creating them for each run, as before.
Trade-offs accepted: Three non-member accounts stay in the database behind the live site until onboarding. They are not admins and are private between runs.
Source: `e2e/test_accounts.sql`.
Status: Active.

---

Decision #: D-060
Date: 2026-12-04
Module: Scope, build order, verified groups
Decision: CSE only for now. Before events, the feed and chats, build verified groups: community, batch, and single-gender section. A section is identified by batch, letter and M or F, never by the semester number. It is only ever set from the official IIUC directory, after an admin has checked the member's ID card; until the directory is loaded, section groups stay closed. One shared audience rule will serve events, the feed and chats. New order: verified groups, events and workshops, user testing, safety, feed with Questions, messages (one-to-one, then group chats); profile photos and extra job fields move to the end. Workshops become the main form of mentoring and one-to-one booking stays.
Rationale: The owner asked for events, workshops, a feed, a helpline, and messaging for batches and sections. Sections are separated by gender, so a self-declared section would let anyone into the other gender's space. An ID in the directory does not prove who typed it, so the card check stays. One-to-one mentoring is thesis claim 4, built and tested.
Alternatives considered: Letting members pick their section; a document that shows the section; confirmation by a class representative (a new role); an admin typing a section in; replacing one-to-one mentoring with workshops; end-to-end encrypted messages (a large build, and admins could not review reported messages unless someone shared them).
Trade-offs accepted: Section groups can be shown only with made-up data until the directory arrives. The directory is real students' personal data and needs the department's permission. Demo members from other departments become CSE; the 64 that the search evaluation is labelled by keep their old text, so some read as law or pharmacy students. An admin who is a student needs a second admin to confirm their section.
Source: Owner in chat, 4 December 2026; `docs/superpowers/specs/2026-12-04-verified-groups-design.md`.
Status: Verified groups built and released 4 December 2026 (`docs/evidence/2026-12-04_verified_groups_checks.txt`). The demo data change moved the search evaluation slightly (reported recall 0.600 to 0.613, same noise), so that file holds the new baseline. The later pieces are not built.

---

Decision #: D-061
Date: 2026-12-04
Module: Events and workshops
Decision: Any verified member may create an event for all of CSE, their own batch or their own confirmed section, and an admin approves it before anyone else sees it. A workshop is an event with a topic and a speaker. Admins' own events are published at once. After approval only the time, place, link and seats can change.
Rationale: The owner chose approval of every event. Students can organise for their own groups, and nothing unchecked reaches members. Fixing the title, text and audience stops an approved event being turned into another.
Alternatives considered: Free creation for one's own batch or section, with only graduates and admins for all of CSE (recommended by Claude); only graduates and admins creating (the 3 December roadmap); approval by an admin of the section's own gender (needs each admin's gender on record and an admin of each).
Trade-offs accepted: Events wait for an admin. Admins of either gender read section events, the one exception to the section rule in D-060; the form and the privacy page say so. New-event notices and reminders stay in the app because the free email limit is 100 a day.
Source: Owner in chat, 4 December 2026; `docs/superpowers/specs/2026-12-04-events-workshops-design.md`.
Status: Built and released on 4 December 2026 (`7957a2b`). Evidence: `docs/evidence/2026-12-04_events_checks.txt`. Known limitation: the place and the link can change after approval without a second check; those going are told, admins are not.

---

Decision #: D-062
Date: 2026-12-04
Module: Notifications, mentoring, verification, email
Decision: (1) Members are told the result of a verification, and admins are told of waiting members and events, at most once an hour for each kind, with a daily reminder. (2) Either person may say whether a session took place, and the first answer stands. Both are reminded before it and asked after it. With no answer in 3 days it closes as completed with `closed_by` empty. (3) A verified student can send a certificate to become a graduate and stays verified until an admin approves; ID, batch and section do not change. (4) Notices are emailed by a Supabase Edge Function through a Gmail account, called by the database. At most 200 a day and 10 to one person, never to made-up addresses, with no names and no typed text. This replaces the Resend route on Vercel, which was never switched on.
Rationale: A plan review found flows that stopped halfway. Nobody was told that they were verified or that someone was waiting, sessions stayed open unless the mentor returned, and a student who graduated had no way to become a mentor.
Alternatives considered: Only the mentor closes a session (one absent person leaves it open and blocks feedback); no automatic closing; a new account on graduating (loses the history); Resend (needs a domain to write to anyone but the owner).
Trade-offs accepted: A session that nobody answered counts as completed, so thesis figures must report those with `closed_by` empty apart. Gmail allows about 500 emails a day, shared with sign-up emails. There is no setting to turn the emails off, and no calendar file.
Source: Owner in chat, 4 December 2026 (agreed to the review's first step); the details are Claude's and the owner can overrule them.
Status: Built and released on 4 December 2026 (`664ade1`). Evidence: `docs/evidence/2026-12-04_loop_checks.txt`. No email goes out until the owner sets `GMAIL_USER` and `GMAIL_APP_PASSWORD` (README, "Email").

---

Decision #: D-063
Date: 2026-12-04
Module: Verification, jobs, privacy
Decision: The daily deletion of ID documents and CVs runs as a Supabase Edge Function, `purge-files`, called by the database at 20:30 UTC with a secret kept in the vault. It replaces the Vercel route. The rules stay: an ID document 30 days after the decision, a file that nothing points to after a day, a CV a day after the application is withdrawn. The function reports back when it finishes, and admins see a warning after two days without that.
Rationale: The route needed two settings that were never made, so it deleted nothing, and nobody noticed. The function has its own access and needs nothing from the dashboard.
Alternatives considered: Setting the two values on Vercel (puts a key that bypasses all access rules on a second host); deleting in SQL (Supabase blocks it and it would leave the files).
Trade-offs accepted: Deletion cannot be undone. A failed day is made up for the next day. The 30 days are fixed in the code. The privacy page does not mention the periods yet, because the schedule has not been seen running.
Source: Owner in chat, 4 December 2026.
Status: Built and released on 4 December 2026. Evidence: `docs/evidence/2026-12-04_purge_checks.txt`.

---

Decision #: D-064
Date: 2026-12-04
Module: Scope, schedule, tracking
Decision: The work up to the pre-defense is cut to four phases and kept in one list, `docs/plan/Tasks.md`: safe basics (privacy option, suspension, reports, account deletion, rules) by 11 December; written help beside the present booking, Home, and a separate real database by 18 December; closing dates on jobs and a second user test by 25 December; then no new features, only faults, evidence and the report. A first user test runs on the site as it is. Connect, messages, feed, phone notifications, batch pages and photos wait until after the pre-defense. The profile option "Everyone, even visitors" is removed.
Rationale: No user had tried the site. The larger plans of the same day left no time for testing and the report, and rebuilding mentoring would have put thesis claim 4 at risk a month before the defense.
Alternatives considered: Minhajul's full feature list in seven pieces (`2026-12-04-merged-plan.md`); rebuilding Home, mentoring and the member page first (`2026-12-04-product-blueprint.md`); starting again from zero.
Trade-offs accepted: The owner's and Minhajul's social features come later. Adding features stops on 25 December, which ends the "no freeze" of D-054. Help in writing and booked sessions stay two things.
Source: Owner in chat, 4 December 2026 ("Okay", after Claude's critique of its own plan), asking for small pieces and a record of what is done. Minhajul has not agreed yet (task O4).
Status: Accepted

Decision #: D-065
Date: 2026-12-04
Module: Safety, testing
Decision: (1) Admins can open the page of any member, also one who chose "Only me", is not verified or is suspended; the page tells them that nobody else sees it, and the privacy and About pages say so. (2) A member is told why they are suspended and not by which admin. The admin's name is only in `suspensions`, which members cannot read. (3) A branch whose migrations are not on the hosted database is checked in the browser on GitHub Actions, against a throwaway Supabase with made-up people (`.github/workflows/browser.yml`).
Rationale: (1) Someone who misbehaves could otherwise hide from admins with one setting, and a suspension could not be lifted. (2) It protects the admin, who may share a class with the member. (3) The hosted database is also behind the live site, so it gets a migration only at the release, and screens must be seen before that.
Alternatives considered: Admin actions on a separate page with a member picker; applying each migration to the hosted database at once; a local Supabase (Docker did not start and the computer has too little free memory); a paid Supabase branch.
Trade-offs accepted: "Only me" does not hide a profile from admins. The browser run adds about three minutes of CI to each push on a sprint branch.
Source: Built by Claude under D-064. The owner approved the design in its smaller form; point 1 and 2 are details it did not settle.
Status: Accepted, live since 4 December 2026 (`b749f42`)

---

Decision #: D-066
Date: 2026-12-04
Module: Safety, jobs, privacy
Decision: (1) A job that an admin closes stays closed: its poster reads the reason, not who wrote it, and can post a corrected one. This adds two columns to `jobs` and the notice `job_closed`, which the approved design did not list. (2) A report keeps a copy of what the profile, job or event said when it was reported. (3) A member can also report someone seen by nobody, if they have a mentoring request or a job application with them; the form does not name that person. (4) An admin cannot close a report they sent.
Rationale: (1) The poster could otherwise open the job again at once. (2) The poster can edit or delete a job, which would remove the evidence. (3) A hidden member can write to a graduate in a request, so there must be a way to report it.
Alternatives considered: Letting the poster reopen after a correction (an admin would have to check again); keeping only a link to the job; suspending the member as the only way to remove a job.
Trade-offs accepted: Nothing stops a poster from posting the same job again; then the member can be suspended. A site with one admin cannot close a report about that admin or sent by them, so the real site needs two. A report holds a copy of a profile text for up to 12 months after it was closed, or until the account goes.
Source: Built by Claude under D-064; the owner can overrule these details.
Status: Accepted, live since 4 December 2026 (`b749f42`)

Decision #: D-067
Date: 2026-12-04
Module: Account, privacy, safety
Decision: (1) A member deletes their account at `/profile/delete`; one database function checks the password, cancels what is coming and deletes the account, and foreign keys do the rest (since D-068 two functions: one counts the try, one answers and deletes). (2) Only wrong passwords count towards the 5 in an hour. (3) Reports they sent stay without their name; reports about them go. (4) The rules page has five rules: the four of the approved design, and "Post only what is real"; the fifth also covers what is said in a session.
Rationale: (1) A server job with the service key would be a second way to delete anyone. (2) The right password ends the account, so there is nothing else to count. (3) A report is about someone else, and deleting must not make it disappear.
Alternatives considered: Marking an account as deleted and keeping its rows; a waiting time of some days in which it can be undone; a link by email.
Trade-offs accepted: It cannot be undone. A session and its feedback go for the other person too, so thesis figures are exported first (D6). Someone who was reported, but not yet suspended, can delete their account and the reports with it. What an organiser wrote in an event stays, also their own name. The password check is only as strong as the sign-in provider's rule for changing a password; that setting belongs to B11.
Source: Built by Claude under D-064; the owner can overrule these details.
Status: Accepted, live since 4 December 2026 (`b749f42`)

Decision #: D-068
Date: 2026-12-04
Module: Safety, account, testing
Decision: What the review of phase A changed. (1) Deleting an account takes two calls: `try_my_password` counts the try and answers nothing, `delete_my_account` answers from the counted tries and deletes. A right password counts for one minute. (2) No record a member can read names the admin who suspended them: a claim that a suspension cancels is logged without a name, and members cannot read who decided about their event. (3) A job cannot become active while its poster is being suspended. (4) A signed-in member who opens something that is gone sees a short page inside the app, not the visitors' page with "Sign in". (5) Every browser script can run on GitHub against a throwaway database: `git push origin HEAD:check/all`.
Rationale: (1) One call could be made to fail after the function had run, which would undo the count of a wrong try. (2) D-065 promises it. (4) Closed jobs and deleted accounts make that page common. (5) Four older scripts had not been run since the forms changed, and nobody had noticed.
Alternatives considered: (1) A count outside the transaction (needs an extension or a second connection); a limit in the web server, which a direct call to the database goes round.
Trade-offs accepted: For one minute after the right password, the same open session can delete without it. An ordinary verification decision still shows its admin's id to the member through the database, as before. A poster keeps the message and CV that a suspended member had sent them, without the name. Two admins acting on one job and its poster at the same moment, or a suspension at the moment the poster sends "reopen" again, can stop each other; the database then undoes one of the two and trying again works (read in the code, not reproduced).
Source: Findings of the `reviewer` and `qa` agents; built by Claude under D-064.
Status: Accepted, live since 4 December 2026 (`b749f42`)

Decision #: D-069
Date: 2026-12-04
Module: Evaluation (user tests)
Decision: The user test has five cards and takes about 40 minutes: get verified, find someone, ask for a session or set up to mentor, join a meeting, and get or give the answer. Each participant uses one test account, which is verified during the first card. One SQL file makes the accounts for a round and lets the observer answer as the made-up graduates; another removes everything. The same cards are used in the second test, with other people. This replaces the accounts and tasks of D-030.
Rationale: The old kit could not be done as written: nobody could answer a student's request, because no made-up graduate could sign in; the privacy card described something that no longer exists; nothing made the accounts; and it took about 50 minutes with a change of account in the middle. The five cards are the thesis question (verification, search, mentoring) and one event.
Alternatives considered: Keeping all tasks and testing for an hour (people get tired, and five people are hard enough to find); different cards for different people (too few answers per card).
Trade-offs accepted: Creating an event, the privacy choice and jobs are not tried by people, only by scripts. Verification always comes first, so the account does not start the other cards in a fresh state. During a round all test accounts share one password that the participants know; the clean-up on the last day ends that. Faults seen while rehearsing are listed and not fixed, so that the first test shows whether they matter. The consent form changed and the supervisor has not seen it.
Source: Built by Claude after the owner's "Yes, start"; the owner can overrule these details.
Status: Accepted. Walked by a script, not yet by a person. Evidence: `docs/evidence/2026-12-04_testing_kit_checks.txt`.

---

Decision #: D-070
Date: 2026-12-04
Module: Security, testing
Decision: No account on the hosted database may have a password that is written in the repository. The eight old `e2e-` accounts there got random passwords that nobody knows, and their sessions were ended. The older browser scripts run only in the throwaway database.
Rationale: Seven of the eight had passwords that anyone can read in the public repository, and six of those were verified members. Until 4 December anyone could have signed in to the live site as one of them and read members' profiles. No account was an admin.
Alternatives considered: Deleting the accounts. The owner chose to keep them, locked (4 December 2026).
Trade-offs accepted: The recorded sessions of these accounts all came from our own connections, but the database does not keep old sessions for ever, so this does not prove that nobody else signed in. The profiles there belong to made-up people and to the few real test accounts.
Source: Found by Claude while preparing the testing kit.
Status: Closed on 4 December 2026. All eight sign-ins were tried afterwards and refused.

---

Decision #: D-071
Date: 2026-12-04
Module: Scope, schedule
Decision: The change to a real product waits until the thesis is defended: the separate database, the test site, its settings, the switch, the weekly copy and the invitations to graduates (B9 to B15). The thesis report does not cover them. This changes that part of D-064.
Rationale: The owner's choice. The time before the defense goes to written help, the user tests, the evidence and the report.
Alternatives considered: A real database by 18 December with 10 to 15 invited graduates (D-064).
Trade-offs accepted: Evidence from people comes only from the user tests with made-up data, and the report must not claim real use. No real members are invited before the switch, because the present database holds made-up people and test accounts.
Source: Owner in chat, 4 December 2026.
Status: Accepted

Decision #: D-072
Date: 2026-12-05
Module: Jobs, schedule
Decision: (1) The tasks of phase C and the faults of the audit are built now, one after another, without waiting for their planned week or for written help (B1 to B8). Releases keep their order of approval. (2) A job may carry an optional closing date, the last day on which it takes applications, on Bangladesh's calendar and at most a year ahead. The database refuses a late application itself; a job in the database closes the post within an hour and five minutes after midnight, and the screens treat it as closed at once. Reopening a job whose date has passed removes the date. No notification tells the poster that a job closed by itself.
Rationale: The owner asked not to wait for dates. An optional date leaves every existing job as it was. Leaving the date out of the reopen step would close the job again within the hour.
Alternatives considered: A required date (old jobs would need an invented one); closing only in the screens (the database would still accept applications); asking for a new date on reopening (one more screen for a rare action).
Trade-offs accepted: A poster finds out that the job closed only by looking. A new notification kind would be one more database change.
Source: Owner in chat, 5 December 2026 (order of work); the date rules were chosen while building.
Status: Accepted

Decision #: D-073
Date: 2026-12-05
Module: Frontend, accessibility
Decision: With large text on a narrow screen the signed-in header drops the site name and the profile icon, the bottom bar becomes two rows of words without icons, the pager wraps, the buttons of a long form are no longer pinned above the bar but stand one above the other at its end, and the two largest title sizes stop growing at 11.25% of the screen width. Pausing the moving parts (audit fault B5) is not changed.
Rationale: At a 32 px browser font on a 375 px phone, Sign out, the Profile tab and Next page could not be reached, and long titles broke inside a word. These are layout faults; the motion is a choice the owner made in D-041 and D-043 and is theirs to change.
Alternatives considered: Icons without words in the bar (loses the words for the people who enlarge text); a bar that scrolls sideways (hides a tab); hyphenated titles (depends on the browser having a dictionary).
Trade-offs accepted: Large titles grow to about 1.25 times, not 2 times, on a phone, which falls short of the 200% of WCAG 1.4.4 for those words only; body text grows in full. The two-row bar takes about a quarter of the screen. With large text a long form has to be scrolled to its end to save it.
Source: The audit of 3 December; chosen while building.
Status: Accepted by Claude under the owner's delegation; not yet seen by the owner.

---

Decision #: D-075
Date: 2026-12-06
Module: Admin, security
Decision: Admins get an overview at `/admin` and a read-only record at `/admin/audit` with five views: decisions (`verification_requests`), status log (`verification_events`), suspensions, sections and events. No database change. Event decisions are shown without who decided. Home keeps its five admin links and gains one to the overview.
Rationale: The Master File makes "Admin console: verification queue, audit trail" a Must. Verification needs two views because a refused graduate claim of a verified student changes no status, so the log has no row for it, while decisions are deleted with the member's account. The database gives `event_decisions.actor_id` to no signed-in role; showing it would need a new admin-only function on the hosted database. Keeping the Home links leaves the browser scripts and the testing kit as they are before the first test.
Alternatives considered: One merged timeline (needs a database function, or merging in the app with paging across tables); a log row for the refused upgrade (the table requires a status change); replacing the Home links with one.
Trade-offs accepted: Who approved an event cannot be seen in the site. A decision about a member who deleted their account is no longer listed under Decisions.
Source: Design `docs/superpowers/specs/2026-12-05-admin-overview-design.md`; owner in chat, 6 December 2026.
Status: Accepted

Decision #: D-076
Date: 2026-12-06
Module: Frontend
Decision: The frontend review fixes faults only. Graduate badges are tinted green and category badges outlined white; the header's current icon gets a ring. The motion, the spacing and type scales, and the files the unmerged sprint-help branch changes are left as they are. D-074 and D-075 are used on the branches sprint-help and sprint-admin.
Rationale: The two badge kinds looked identical. The public pages measured without overflow or contrast faults, so rewriting scales across every file would risk the pages for no fault seen. The motion is the owner's choice (D-041, D-043, task C3c).
Alternatives considered: A new spacing and type scale in every file; reduced-motion rules; editing sprint-help's files and resolving the conflicts later.
Trade-offs accepted: The signed-in pages were only read in source. Some pages were not reviewed until sprint-help merges.
Source: Owner's request for an unsupervised review, 6 December 2026.
Status: Accepted by Claude under that request; not yet seen by the owner.
