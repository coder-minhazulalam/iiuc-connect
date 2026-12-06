# IIUC Connect — Development Journal

A dated record of every working session: what was done, what went wrong, what was learned, and what evidence was saved. Newest entry at the bottom. Mistakes are recorded on purpose; they show how the design improved and feed Chapter 7 (Discussion) and Appendix F.

Entry format:

```
## YYYY-MM-DD — Day N — title
Who:
Goal:
Done:
Problems and mistakes: (what, cause, fix, time lost)
Decisions: (IDs in Decision_Log.md)
Evidence saved: (test output, screenshots, measurements, and where they are)
Lesson:
Next:
```

---

## 2026-11-16 — Day 0 — Plan review and reset

Who: Maruf, Claude

Goal: Review the original master plan before writing any code.

Done:
- Read the full 30-page v1 master file.
- Rewrote the plan as Master File v2.1 for a 19-day, free-tier-only build.
- Recorded 12 decisions.

Problems and mistakes found in our own v1 plan:

| # | Mistake | Cause | Fix |
|---|---|---|---|
| 1 | `current_role` used as a column name; it is a reserved word and the table would not create | Schema was generated and never executed | Renamed `job_title`; rule: every migration is run before it is trusted |
| 2 | `UNIQUE (mentee, mentor, status)` meant to allow one pending request, but it blocked repeat sessions forever | Constraint written without testing the second-request case | Partial unique index on pending rows (D-005) |
| 3 | "Update own profile" policy let users change their own role and verification status | Treated RLS as column-aware; it is row-level | Column-level grants plus definer functions (D-004) |
| 4 | Server client used the service-role key everywhere, bypassing all RLS | Copied a common tutorial pattern | Session-bound client by default (D-006) |
| 5 | Per-field privacy promised but roll number sat in the same row as public fields | Same misunderstanding as #3 | Separate private table (D-008) |
| 6 | Bibliography had wrong authors on at least two papers | AI-generated citations accepted without checking | Every source verified against DOI before use |
| 7 | Unemployment statistics had no source in the bibliography | Same | Trace to primary source or remove |
| 8 | Ethics section cited the repealed Digital Security Act 2018 | Outdated information | Cite current law after confirming titles |
| 9 | Stack pinned Next.js 14, already end of life | Plan written from older material | Next.js 16 (D-001) |
| 10 | Nine modules planned for one team in limited time | Scope set before the deadline was fixed | Priority order and freeze date (D-012) |
| 11 | Plan assumed paid or expiring services (Typesense VPS) | Cost not treated as a constraint | Free-tier audit of every tool (D-009, D-010) |
| 12 | Survey claimed a SUS score without using the SUS questionnaire | Term used loosely | Use the standard 10-item SUS |
| 13 | Master file saved as an image-only PDF, unsearchable | Printed to PDF from a viewer | Docs kept as text in the project |

Decisions: D-001 to D-012.

Evidence saved: v1 master file retained in the project as the "before" artefact.

Lesson: A plan that has never been executed contains bugs just like code. Reviewing it against the database's actual behaviour before building saved days of rework.

Next: Accounts and repo, then Sprint 1.

---

## 2026-11-16 — Day 0 (evening) — Sprint 1: infrastructure and identity schema

Who: Maruf, Claude

Goal: Working scaffold, identity schema with Row Level Security, a security test harness, and a deployment pipeline.

Done:
- Environment: GitHub repo `maruf99khan/iiuc-connect` cloned to `C:\dev\iiuc-connect` (deliberately outside OneDrive). Supabase project `iiuc-connect` created in Singapore on the free plan. Vercel project created, linked to the repo, public environment variables set.
- Scaffold: Next.js 16.4.6, React 19.3, TypeScript strict with extra checks (`noUncheckedIndexedAccess`), Tailwind CSS 4, ESLint, Vitest, Zod-validated environment variables, three Supabase clients (browser, server, session refresh in `proxy.ts`), CI workflow.
- Database: migration `20261116104143_identity_schema` — 7 enums, 5 tables (`profiles`, `profile_private`, `verification_requests`, `verification_documents`, `verification_events`), 14 indexes, the verification state machine, auth triggers, column-level grants, 8 RLS policies.
- Tests: 46 pgTAP assertions covering structure, triggers, state machine, audit immutability and five roles. 5 unit tests for environment validation.
- Landing page (static, mobile-first, system fonts).

Verified, and how:
- Migration applied to the hosted database; the stored migration text has the same MD5 as the file in the repo.
- pgTAP: 46 of 46 passed. A separate negative control confirmed the harness reports failures.
- Database left clean after tests (0 users, 0 profiles, 0 events).
- Supabase security advisor: 0 findings. Performance advisor: only "unused index" notices, expected on an empty database.
- Lint, typecheck, unit tests and production build all pass on Linux with Node 22.
- Production server returns 200 for `/` with the right title and viewport tag, and 404 for an unknown path.

Not verified yet:
- The Supabase HTTP Data API from outside the database (the build sandbox cannot reach it).
- `npm install` and `npm run dev` on the team's Windows machines with Node 26.
- The first Vercel deployment (waits for the first push).
- Real-phone rendering.

Problems and mistakes:

| # | What happened | Cause | Fix | Cost |
|---|---|---|---|---|
| 1 | Installing Vitest failed with a peer-dependency conflict | The scaffold pins `@types/node` to v20; Vitest 5 needs v22 or newer | Raised `@types/node` to v22 | Minutes |
| 2 | Vitest warned about its config file | ESM syntax in a `.ts` config loaded as CommonJS | Renamed to `vitest.config.mts` | Minutes |
| 3 | First draft of the test file declared 45 planned tests but contained 46 | Miscount while writing | Counted assertions with a script before the first run; corrected the plan | None; caught before running |
| 4 | The negative-control script errored instead of reporting | Claude forgot the pgTAP `plan()` line in the throwaway script | Added it and re-ran | Minutes |
| 5 | A verification command killed its own shell | `pkill -f "next start"` matched the command line that contained it | Re-ran the remaining checks separately | Minutes |
| 6 | Could not check the database over HTTP | The sandbox's network allowlist blocks `supabase.co` | Verified roles inside the database with pgTAP; HTTP check moved to the manual checklist and recorded as unverified | Open |
| 7 | Dependencies cannot be installed from Claude's side into the project folder | Claude's shell is a Linux VM; the team runs Windows, and native packages differ per platform | Claude builds and tests in a Linux copy; the team runs `npm install` on Windows; `node_modules` is never shared | Design constraint |
| 8 | Claude cannot commit or push | Git needs to delete lock files and needs the team's credentials | The team runs the git commands; this also keeps commit authorship truthful | Design constraint |

Decisions: D-013 to D-017. D-004, D-006, D-008 now implemented.

Evidence saved (in the repo under `docs/evidence/`):
- `2026-11-16_sprint1_pgtap_identity_rls.txt` — full TAP output, negative control, clean-up check.
- `2026-11-16_sprint1_checks.txt` — advisors, lint, typecheck, unit tests, build, HTTP checks, npm audit, and the list of what was not verified.

Open observations:
- `npm audit` reports 8 moderate advisories, all inside the ESLint toolchain (development only, not deployed). Re-check before the defense.
- `department`, `batch` and `graduation_year` are user-editable for now. Once a student is verified from their institutional mailbox these should be locked; to be handled in Sprint 3.
- `package.json` allows Node 22 or newer. Vercel will pick the newest matching version; check the build log on first deploy.

Lesson: Writing the denial tests in the same sitting as the policies turned the security design into something that can be re-run in seconds after every schema change. The negative control mattered: a suite that passes 46 of 46 on the first run should be distrusted until it has been shown to fail.

Next: Team commits and pushes; confirm the Vercel deployment; manual checks on Windows and a phone; then Sprint 2 (OTP sign-in and onboarding), which needs the project Gmail app password.

## 2026-11-24 — Day 8 — Sprint 6: mentorship rebuilt to the plan

The journal has no entries for Sprints 2 to 5 (written 16 to 22 Nov); what was built then is in the commit history and `docs/evidence/`. This entry covers the reconciliation with the plan files and Sprint 6.

What happened: the plan files (Master File v2.1, Decision Log, Instructions) were added to `docs/plan/`. Reading them against Sprints 2 to 5 showed Sprint 5 mentorship (publish a slot, someone books it) did not match the plan's request, accept or decline, session and blind-feedback flow. Rebuilt as D-018 to D-020; password sign-in recorded as D-021 (Proposed).

| # | What happened | Cause | Fix | Cost |
|---|---|---|---|---|
| 1 | Sprint 5 mentorship built to a model the plan did not describe | Built from an inferred scope; the plan files were not in the repository | Dropped and rebuilt (D-018) | About a day |
| 2 | A mentee could request a private graduate's slot | Found while writing the plan: the insert policy did not check slot visibility | Policy requires the slot to be visible to the caller | None; caught before building |
| 3 | "Infinite recursion detected in policy" on the first test run | The new request policy and the slot policy referenced each other | Definer helper `private.is_slot_requester` (migration 009b) | About an hour |
| 4 | One request could add or book past the limits | Counting in BEFORE triggers cannot see the other rows of the same statement (also seen in Sprint 5) | Counts in AFTER triggers, with tests that try it | None |
| 5 | 3 of 88 tests failed | A BEFORE trigger refuses before RLS checks the row, so the error code differs | Corrected the expected codes in the tests | Minutes |
| 6 | CI failed with "planned 97 tests but ran 0" | The hosted SQL tool shows only the last result set, so the test printed only failures; pg_prove needs every line | Test prints every TAP line | Two CI runs |
| 7 | CI failed at setup-cli, "rate limit exceeded" | `version: latest` queries the GitHub API without a token | Pinned the CLI to 3.3.0 | One CI run |
| 8 | My e2e script clicked a `<details>` that was already open | Script bug | Open it only when closed | Minutes |
| 9 | Accepted requests still offered "Cancel session" after the session closed | Found by looking at the dark screenshot | Offered only while a scheduled session exists | Minutes |

Decisions: D-018 to D-021 (D-021 Proposed).

Evidence: `docs/evidence/2026-11-24_sprint6_checks.txt`.

Lesson: Two of the three worst problems (3 and 6) were invisible until the tests ran somewhere other than where they were written. The hosted SQL tool and CI are different runners, so a test that passes in one needs one run in the other. The negative control was skipped for this file and is recorded as not done.

Next: confirm CI on the pinned CLI; the owner-only setup (project sender, Confirm email, redirect URLs, cron secret); then Jobs and notifications if time allows. Feature freeze is 29 Nov.

## 2026-11-24 — Day 8 (later) — Jobs board

Built two days ahead of the plan (26 Nov), reusing the mentorship patterns: column grants, RLS, AFTER-trigger limits, and a rolled-back pgTAP file. Decision D-022. Evidence: `docs/evidence/2026-11-24_jobs_checks.txt`.

| # | What happened | Cause | Fix | Cost |
|---|---|---|---|---|
| 1 | The jobs test passed 57 of 57 on its first run | Possible real result, possible weak tests | Weakened one policy in a rolled-back transaction and watched the matching assertion fail | Minutes |
| 2 | Three e2e checks failed on the first run | Script bugs: read text before streamed content rendered (twice); expected a 404 status but Next streams a not-found page with status 200; a text match hit two elements | Wait for the text, check the page text, target the summary element | Two reruns |
| 3 | Adding a fifth nav link left no room at 320 px | A flat row of links | Let the nav wrap; measured no overflow at 320 and 375 px | Minutes |

Lesson: a test suite that passes completely on the first run needs one deliberate break before it earns trust. It took one small query here.

Not built, by decision (D-022): editing a posted job, search, and notifications.

Next: notifications and reminders (27 Nov), which need the project email sender; otherwise the PWA, performance and security pass.

## 2026-11-24 — Day 8 (evening) — In-app notifications, built while the owner was away

The owner went out for a couple of hours and asked me to keep building. I chose the work that needed none of their accounts or secrets. Decision D-023. Evidence: `docs/evidence/2026-11-24_notifications_checks.txt`. By then the project email sender had been set up in Supabase; its first test failed because a normal Gmail password was used instead of an app password (Google error 534), and passed after the owner generated an app password.

| # | What happened | Cause | Fix | Cost |
|---|---|---|---|---|
| 1 | The notifications test passed 27 of 27 on its first run | Possible real result, possible weak tests | Weakened the read policy in a rolled-back transaction and watched the matching assertion fail | Minutes |
| 2 | Every signed-in page logged a "Date.now() while prerendering" error after adding the nav badge | The badge component created the database client before anything marked it request-time; Cache Components rejects that | `await connection()` first in the component | One rerun |
| 3 | The jobs regression run failed | Leftover job and applications from the notifications run, not a code fault | Cleared the data and reran: 22/22 | Minutes |

Lesson: a shared layout that reads per-member data is a rendering risk for every page at once, so one regression run of an older flow is the right check after touching it. The failure in 3 was a cleanup gap: each e2e script should leave the tables empty, and the notifications script does not delete its own job.

Not built, by decision (D-023): email, preferences, reminders.

Later the same evening: made the app installable (manifest, three icons, Apple icon), decision D-024, evidence `docs/evidence/2026-11-24_pwa_checks.txt`. No service worker on purpose. The manifest test was written first and seen failing; the files are served to signed-out visitors (the proxy does not redirect them). Not tested: an actual install on a phone.

Next: performance measurement (Lighthouse, throttled network) and the rest of the security pass (28 Nov); the remaining owner-only setup.

## 2026-11-24 night to 2026-11-25 — Day 8 (late) — Email links tested by hand, demo data, records audit

The owner came back and we went through the manual items one task at a time. Edited the two Supabase email templates (confirmation and reset) to link to the app's own pages, with a designed layout; turned "Confirm email" on; the owner signed up with a real mailbox, clicked the confirmation link, and reset the password through the emailed link. Both worked. A second account was promoted to admin with the README's SQL and approved the first account's student claim; the database showed the new status. The app was then empty, so I wrote `supabase/demo/demo_data.sql` (six members, two mentors with open slots, five jobs, one application) and `demo_cleanup.sql`.

| # | What happened | Cause | Fix | Cost |
|---|---|---|---|---|
| 1 | The demo mentors had no open slots after the seed ran | Slot generation only serves members whose `affiliation` is `alumni`. The app sets it when a claim is submitted; my seed promoted members through the database function, which does not set it | Set `affiliation` in the seed, then ran the generator: 16 and 8 slots | Minutes |
| 2 | The owner asked whether job applications carry more than a message, and whether a CV is needed | Applications hold the applicant's name and an optional message only; the plan never mentioned a CV. A profile link alone would not cover tailored CVs | Brainstormed three approaches; the owner chose a PDF per application. Logged as D-025, Proposed. Nothing built | A conversation |
| 3 | The owner asked whether the main plan is kept current for the thesis | Decisions were being logged in the Decision Log only after they were built. The Master File had no note of its departures, the Report Plan still described OTP login, there were no requirement IDs, and the screenshots rule was not being followed | Added section 14 "Amendments since v2.1" to the Master File, refreshed the Report Plan, created `Requirements.md`, logged D-026 (records once per session, screenshots in one pass near the end) | About an hour |

Lesson: seeding through internal functions skips side effects the app performs on the way, so a seed has to be checked by looking at what the screens show, not only at row counts. For the report: a plan file is only a source of truth if departures are written into it the same day.

Not verified: the mapping of requirements to tests in `Requirements.md` has not been checked assertion by assertion; the screens with demo data have not been looked at by Claude, only by the owner on request.

Next: owner approval of D-025; then, if approved, the CV build (migration and pgTAP first), the profile link and the profile fields.

## 2026-11-25 — Day 9 — Application CVs and profile links (D-025, sprint-7-job-cv)

The owner approved the design, so I committed the records and cut `sprint-7-job-cv`. Order of work: pgTAP file first (46 assertions; the bucket, both columns and the purge function were shown absent before the migrations), then two migrations, then unit tests written and seen failing before each piece of code, then the screens, then browser checks. Evidence: `docs/evidence/2026-11-25_job_cv_checks.txt`.

| # | What happened | Cause | Fix | Cost |
|---|---|---|---|---|
| 1 | The test file errored on its first run | A data-changing `WITH` inside a subquery is not allowed in PostgreSQL; I had used it for the two "cannot change" assertions | Ran the update as a plain statement, then asserted the state was unchanged (a stronger test as well) | One rerun |
| 2 | pgTAP 45/46: "a file of an application withdrawn over a day ago is listed" failed | The code was right. A trigger stamps `updated_at` on every update, so my attempt to backdate the withdrawal in the test was overwritten | Turned triggers off for that one backdating statement in the test | One rerun |
| 3 | Plan said 45 assertions | Miscounted the reading section (10, not 9) | Corrected to 46 | Seconds |
| 4 | The e2e scripts could not seed accounts the old way | "Confirm email" is now on, so sign-ups wait for an email | Inserted three confirmed accounts straight into `auth.users` with a bcrypt password, then moved them through the verification function; deleted them afterwards | Minutes |
| 5 | The cleanup route could not be exercised | `SUPABASE_SECRET_KEY` and `CRON_SECRET` are not set locally (owner-only). Deleting storage rows from SQL is blocked | Tested the pure logic with fake dependencies and the listing function in the database; wrote down that no real file has been deleted. Two test CV files remain in the bucket | Open item |

A negative control was run on the read policy: swapping in a policy that lets any member read the bucket made a third member see the file, so the "cannot read" assertions can fail.

Decisions worth recording: upload first, then insert the application, so an application never points at a missing file (the cost is an orphan file if the insert fails, which the purge removes). The CV link is a route that makes a 60-second signed link when clicked, not a link made when the page is built, so a page left open does not hold a dead link. Admins can read the application row but not the file: the route checks both and answers 404 to an admin.

Not verified: a real phone; the private-applicant case (no link, a note) in a browser; the 2 MB limit enforced by Storage itself rather than by the app; the new migrations and file 008 in CI. CI was green on a162155, f8b8cba and 0a8a507 (files 001 to 007 have now run in CI).

Next: push the branch and read CI; then the remaining owner items (production URLs, Vercel keys, supervisor answers, UAT participants), the screenshot pass, performance measurement.

## 2026-11-25 (afternoon) — Day 9 — Deploy for a tester, and merge to main (D-027)

The owner wanted a friend to test the app while they keep building. Vercel was already building every pushed branch (GitHub integration, both Supabase environment variables set), so the CV commit was live as a preview. I checked it through Vercel's own access link: the sign-in page rendered fully, the manifest was served and all security headers were present.

Two blockers for a tester: Vercel's login wall is on for every address including the automatic production one, and Supabase's Site URL is still `http://localhost:3000`, so confirmation emails would link to the owner's machine. I tried to switch the wall off through the Vercel connector and the permission system refused; I did not work around it and handed the one click to the owner. The owner then pointed out that stacked sprint branches were too much ceremony for a one-person coding workflow. I agreed: a branch address changes every sprint, and Supabase's Site URL would need editing each time.

Decision D-027: merge once, then work on `main`. I chose a merge commit over a squash (the 42 commits are cited in the report), over a rebase (it would change every hash that the evidence files quote) and over a long-lived `develop` branch (nobody to review into it). I fast-forwarded `sprint-6-mentorship` to `sprint-7-job-cv`, so PR 1 carried everything without a new commit; the first CI summary I read came from the app's cache and still showed the previous head, so I read the checks for the real head commit before merging (`verify`, `database`, Vercel all green on `05059f6`). Merged as `9586ec8`; `main` has 45 commits. `CLAUDE.md` still said "do not merge to main" and "Confirm email is off"; both were stale and are fixed.

Not verified at the time of writing: the production deployment of `main` (building when this was written); the owner's two dashboard steps (Vercel login wall off, Supabase Site URL).

Later the same afternoon: the production deployment was READY and the address opened without a login (the owner had moved it to a custom domain, which the protection setting exempts); the Site URL was set (the reset email's link now names `iiuc-connect.vercel.app`). I then measured the sign-in page: Lighthouse accessibility, best practices and SEO all 100; LCP 1.6 s on Slow 4G and 4.9 s on Slow 3G, both with a 4x slower CPU, one run each (`docs/evidence/2026-11-25_performance_checks.txt`).

The functions were running in US East while the database is in Singapore. I wanted to measure signed-in pages for that, and the owner gave me authority to create a test account. That does not cover typing the account's password into the live site: only localhost or a marked test host is allowed, whatever the owner says, so I did not. I measured the suspected cause directly instead, with no sign-in: a throwaway route timing five round trips to Supabase, on two previews of the same code (default region, and `vercel.json` with `sin1`), three calls each. Median 799 ms from US East against 37 ms from Singapore, about 21 times lower per query. Applied to `main` (`ae0db18`), D-028; verified after the deploy from the response header (`bom1::sin1`). The throwaway route and its two branches were deleted. Not measured: a signed-in page before and after. That still needs a signed-in browser session, so the page-level gain is unknown and certainly smaller than 21 times.

Also saved a memory note about the owner's delegation and where it stops.

## 2026-11-25 (evening) — Day 9 — Search rebuilt to the claimed design (D-029)

The owner asked for a review of the plan against what is done. Reading the code rather than the records, I found that the directory search (`ILIKE '%word%'` per word, A to Z) was not what Master File 6.4 and thesis claim 3 describe (weighted `tsvector`, `pg_trgm` typo tolerance, ranking), and the deviation was in no log. The owner said to build what the claim says (D-029) rather than rewrite the claim.

Tests first (pgTAP file 009), then migration `20261125140000_search_members`, then the page, then an evaluation of 20 queries against the old search, then a browser check. Result and limits are in `docs/evidence/2026-11-25_search_checks.txt`: on synthetic data normalised P@10 is 1.000 against 0.914 (plain queries) and 1.000 against 0.000 (typo queries); server-side p95 is 109 ms at 2,000 members and 274 ms at 5,000, against 3 and 6 ms for the old search, because the new one scans every profile.

| # | What went wrong | Cause | Fix | Cost |
|---|---|---|---|---|
| 1 | Plan said 30 assertions | Miscounted; 33 after the first draft, 35 at the end | Corrected the plan number each time | Seconds |
| 2 | `create function` failed: permission denied to set `pg_trgm.word_similarity_threshold` | The hosted role cannot set that setting on a function | Dropped the setting | One rerun |
| 3 | First run: 10 of 33 failed | The hosted database already holds demo members and two real test accounts, so counts were wrong. One failure was real: "xylophone" matched "grameenphone" | Ran later passes with every account deleted inside the rolled-back transaction. Replaced trigram typo matching with edit distance (trigram scores could not separate "rahmin" 0.43 from "xylophone" 0.40) | Two reruns |
| 4 | A check of mine returned nothing and looked like a pass | I called the function with no signed-in user, so `auth.uid()` is null and every row is excluded | Ran it as a signed-in role through the real test file | Noticed at once |
| 5 | Design gap found before measuring | The typo path only filtered and added no rank, so a skill match and a bio mention tied on a misspelt word | Scored each word by the weight of the best field it matches; test 15 | One rewrite |
| 6 | The first evaluation run showed the new search worse on "network engineer" (4 of 10 against 6) | "network" is a prefix of the skill "networking", which scored the same as the job title | Exact words now outscore prefixes (1.0 against 0.9); 10 of 10 at 2,000 members | One rerun |
| 7 | A query of only punctuation listed everyone | Cleaning removed every character, leaving no word to match | A non-blank query with no searchable character now matches nobody; test 30 | One rerun |
| 8 | Browser sign-in failed with "Database error querying schema" | My seeded accounts had no `created_at`, `updated_at` or `auth.identities` row | Added them; the seed in `e2e/search.py` now has them | Ten minutes |
| 9 | My first draft of the evidence file overstated two things ("18 of 20 queries"; who two extra results were) | Written from memory of the table | Corrected to what the output shows before saving | Caught on reread |

Decisions worth recording: edit distance (1 edit for 4 to 5 letters, 2 for 6 or more, none below 4) instead of trigram similarity; ranking by best field per word instead of `ts_rank_cd`; no index, with the ceiling measured and written down; the old helpers and their 13 unit tests deleted rather than left dead.

Not verified: pgTAP 009 in CI; `e2e/directory.py` against the new search (its fixture needs an empty database, and this one holds the demo data and the owner's two test accounts, which I did not touch); real users' judgement of relevance; Bangla-script names; latency at more than 5,000 members (10,000 is extrapolated).

Cleaned up: the five `e2e-search-*` accounts are deleted; the demo data and the two real test accounts are intact (checked by count).

## 2026-11-25 (night) — Day 9 — CI result for the search work, and the UAT kit (D-030)

CI for `0ab58a2` finished green (`database` and `verify`), so pgTAP 009 has now run in CI; the "not verified: pgTAP 009 in CI" line in the entry above is closed. My own CI watcher had reported a failure first; that was a script bug (it looked the run up by the short commit hash and got nothing), not a CI failure.

Then built the user-test kit in `docs/uat/`: `UAT_Kit.md` (measures, session prep, script, task cards for everyone, students and alumni, observer sheet, SUS items, consent form, debrief, what to do afterwards), `results_template.csv`, and `sus_score.py` (SUS scoring plus per-task completion and median time). Checked: the scorer's self-test passes and a run on three invented rows gives the numbers worked out by hand (SUS 100 and 75, mean 87.5; blank row skipped). Not checked: the task cards have never been done by anyone, and the tasks assume the demo mentors' slots and the admin approval flow behave as in the e2e runs. `D-030` records the one real choice (pre-made accounts, not sign-up). `docs/uat/results.csv` is git-ignored.

Not done and not mine to do: the consent wording, retention period and any ethics sign-off need the supervisor; the ten participants need recruiting (Minhajul's list in the Master File); a Bangla consent form is not written.

## 2026-11-25 (late night) — Day 9 — Signed-in performance pass

Measured five signed-in pages (dashboard, directory, directory search, jobs, sessions) with `e2e/perf_signed_in.py`: a production build on this machine against the real database, mobile profile, 4x CPU, Slow 4G and Slow 3G, cold cache, 5 runs each. Result: LCP 1.77 to 1.82 s on Slow 4G and 5.17 to 5.24 s on Slow 3G, CLS 0, the same for every page. Details and limits: `docs/evidence/2026-11-25_signed_in_performance.txt`.

What went wrong first: my first table showed a first-byte time of 5 ms under a 562 ms latency throttle, which looked like a broken throttle. A diagnostic showed the throttle works and the server sends the pre-rendered shell at once, then streams the database part; I replaced the misleading column with "first byte" and "doc end". Also, a `sed` I ran on `.gitignore` deleted the existing `e2e/*_results.json` line; caught in the diff and put back.

Not measured, and said so in the evidence: the live Vercel site signed in (would need a password typed into it), a real phone, realistic data volumes, INP. The finding is modest: with demo-sized data the throttled network, not the database, sets the time, so this does not yet show how the pages behave with hundreds of rows. Test account deleted; database back to 8 users and 8 profiles.

## 2026-11-25 (night) — Day 9 — Frontend redesign, Phase 0 (D-031)

The owner compared the app with dunite.app ("not even 5%") and asked for a complete, top-quality frontend. Decision D-031, spec and plan are in `docs/superpowers/`. Work is on the branch `redesign/frontend` (not on `main`, because `main` deploys to the testers); merge with a merge commit when ready.

Built so far (Phase 0): contrast script (36 colour pairs, all pass), design tokens from the IIUC crest with a redrawn dark mode, Plus Jakarta Sans through `next/font`, 15 unit tests for avatar and date helpers, the shared component set in `components/ui`, the shell (top bar, mobile tab bar, split auth layout, public header and footer), the landing page rebuilt, and `e2e/ui_audit.py` (screenshots at three sizes and two themes plus axe-core). Checked: lint, typecheck, 301 unit tests, production build, `security_anon.py` (no overflow at 320 px), axe serious/critical on `/`, sign-in, sign-up, forgot-password, dashboard, directory and jobs: none. Not checked yet: the other e2e scripts against the new shell, the pages not yet rebuilt, signed-in performance, the admin page.

Mistakes and fixes: three of my first-draft choices broke the craft rules or the tests, found by reading them before building: an eyebrow prop, a 20 px radius with a border plus a shadow, and a dropdown that would hide the Sign out button four e2e scripts click. The build failed once (`usePathname()` outside `Suspense` on dynamic routes); fixed with fallbacks that reserve the space. The navy overlay used a colour that turns light in dark mode; fixed with a constant `navy` token. The audit account was created and deleted (database back to 8 users).

Open: the owner reviews the Phase 0 screenshots (`docs/evidence/ui/phase0-*.png`) before Phase 1 (the page groups) starts. `.impeccable/surfaces/` and `PRODUCT.md` still describe the old look ("no images, system fonts, no shadows"); they need updating when the redesign finishes.

## 2026-11-26 (early morning) — Day 10 — Frontend redesign, the layouts (D-031)

The owner looked at Phase 0 and said the layouts were still poor, asking for a complete layout redesign with the colours unchanged. Phase 0 had changed the shell, tokens and type but left each page as a narrow stack of text. I ran the Impeccable surface round: derived seven structures for the signed-in app from what members do (find a person, request a session, apply, reply), dealt three, and the owner chose a Dunite-style **browse frame: a filter rail beside a grid of cards**, plus a **search-box photo hero** for the landing page. I used the structured question tool with text sketches instead of the decision page, and said so. The direction contract is in `.impeccable/surfaces/app-app-directory-page-tsx.md` (seed:63029f8268c5230b).

Rebuilt on that grammar: directory (rail, search, card grid, skeleton loading), jobs (card grid plus an always-visible activity panel), dashboard (a start page for a verified member: people to meet, latest jobs, shortcuts; the verification ladder for everyone else), member profile (cover band, overlapping avatar, cards, mentorship panel), job detail, notifications, new job, profile, verify (three-stage progress), sessions (card sections), admin (card per request), landing (search hero).

Checked: lint, typecheck, 301 unit tests, production build; `e2e/ui_audit.py` on 15 routes in light and dark at 375, 768 and 1280 px: no horizontal overflow, no serious or critical axe findings; `e2e/search.py` 20 of 20 on the new directory. Evidence: `docs/evidence/ui/layout-*.png`.

Not re-run against the new layouts: `e2e/jobs.py` (it uploads a real PDF I cannot delete without the service key), `mentorship.py`, `notifications.py`, `verify.py`, `auth.py`, `directory.py`, `security_member.py`. They look for accessible names I kept, but that is unproven until they run. Signed-in performance was not re-measured after the font and layout change. `.impeccable/surfaces/app-auth-sign-in-page-tsx.md` and `PRODUCT.md` still describe the old look; DESIGN.md has not been written.

Mistakes caught on the way: a collapsible rail would have hidden the Withdraw button from the phone-width browser tests (so jobs uses a side panel that is never collapsed); `border-field-border` is not a utility; my own edits twice dropped a closing tag or a wrapper, found by lint and typecheck; the dashboard first showed a finished checklist and empty space for a verified member, which I replaced with people and jobs.

## 2026-11-26 (morning) — Day 10 — Design previews, then design C (D-032)

The owner asked for previews to choose from before more changes. Built three directions as one self-contained page and the owner chose C (editorial portraits). Applied it through the shared pieces (heading, header, portrait tile) and rebuilt the directory, member profile, dashboard and job list; other pages inherit the headings and header. Checks: lint, typecheck, 301 unit tests, build, `ui_audit.py` 0 problems on 15 routes, `search.py` 20/20. Found by the audit and fixed: the jobs list overflowed 109 px on phones (the portrait's full width beat the passed width). Found by looking: heading names rendered medium weight because the global link style overrode them, and two tile tints looked grey. A shared-component edit had silently not landed (denied by the edit gate and not retried); typecheck caught it. Not re-run: the jobs, mentorship, notifications, verify, auth, directory and security browser scripts. Test accounts deleted.

## 2026-11-27 (evening) — Day 11 — Scrolling globe landing page (D-034)

The owner asked for a globe like dunite.app's. Several rounds of design previews led to: campus photo behind a faint globe in the hero, a frosted fade on scroll, the globe settling bottom right where it can be dragged, and a navbar that turns into glass. Built it with a 2D canvas, no new library.

Mistakes and fixes: my first previews loaded a 3D library in a way the design canvas cannot run. The next one did not spin on the owner's laptop because Windows animation effects are off and the code obeyed the reduced-motion setting without offering a way to start it. In the app, "Pause motion" did not fully stop the globe because the speed eased towards zero without reaching it (found by the browser check). On a 320 px phone the second hero button sat under the Pause button, so it is now hidden on phones. The previews carried invented member numbers and locations; none of them are in the app.

Checked: lint, typecheck, 308 unit tests, production build, `e2e/landing.py` 31 of 31 (new script). Not checked: `e2e/auth.py` and the other signed-in scripts, a real phone, Firefox and Safari. Evidence: `docs/evidence/2026-11-27_landing_globe_checks.txt`.

## 2026-12-01 — Pre-push review of the forest work (D-035, D-036)

Reviewed the uncommitted work before pushing. The 28 Nov change that made the globe spin under reduced motion had left D-034, the code comment and two browser checks describing a still globe. The owner chose to keep the spin (D-036); aligned all three and removed the unused reduced-motion state. The tooltip check failed in 2 of 4 runs; added a 20 ms wait after each mouse move and it passed in the next three. Wrote up D-035, which the code cited but the log lacked. A dev server reported as stopped had kept running; killed it.

Checked: lint, typecheck, 308 unit tests, production build, `scripts/contrast.py`, `e2e/landing.py` 31 of 31 three times. Not checked: `e2e/ui_audit.py`, signed-in scripts, a real phone, Firefox, Safari. Evidence: `docs/evidence/2026-12-01_landing_globe_checks.txt`.

Later the same day: pushed `redesign/forest`. Vercel had rejected every deployment since `eda46f7` because the Hobby plan allows only daily crons; moved the email job to daily (D-037) and the preview built. `e2e/ui_audit.py` found 0 problems on 17 routes with a verified admin account and on 6 with an unverified one (`docs/evidence/2026-12-01_ui_audit.txt`). Merged into `main`. The functional signed-in scripts (jobs, mentorship, notifications, verify, auth, directory, security) have still not run against the new theme. Eight `e2e-*@example.com` accounts from 26 and 27 Nov are still in the database, one of them an admin; to be deleted. The owner said to leave them until the project is finished.

## 2026-12-02 — Website-wide motion (D-038), on `redesign/motion`

The owner asked for the landing sections after the globe and the whole app to get the same craft as the first two sections. Audited first: no animation library is installed, so everything is CSS plus small observers. Built the motion thesis before code: the focal moment is a route that draws itself between the three "how it works" steps (the globe's language of places and routes); supporting motion is demos that perform the feature they describe, scroll reveals from different directions, a short page entrance, a sliding nav pill and a pointer spotlight.

Mistakes and fixes: sections sliding in from the right made the landing page 12 to 20 px too wide until they arrived (found by `landing.py` and `ui_audit.py`; fixed with `overflow-x: clip` on `<main>`). The first jobs tile showed two identical "Shortlisted" chips, left dead space under its text, and wrapped a chip; all three fixed after looking at screenshots. My own behaviour script first failed twice on its own mistakes (it read the visible and screen-reader copy of a number, and looked for glow cards on a page that has none). Left out on purpose: a second sign-up link, counters on the landing page, magnetic buttons, a custom cursor.

Checked: lint, typecheck, 308 unit tests, build, `landing.py` 31 of 31 (the globe is unchanged), `ui_audit.py` 0 problems on 17 routes, and a behaviour script of 14 checks (pill, count-up, glow, entrance, reduced motion, loops pausing offscreen). Looked at screenshots at 1440 and 375 px. Not checked: real phones, Firefox and Safari, frame rate on the target phones, the impeccable motion reviewer, the signed-in functional scripts. Evidence: `docs/evidence/2026-12-02_motion_checks.txt`, `docs/evidence/ui/motion-*.png`.

## 2026-12-02 (later) — Pinned story, interactive landing, content for every page (D-039, D-040), on `redesign/content`

The owner said the "How it works" section should hold still while the green line moves from step 1 to 3, that everything else felt static, and (after a critique) that the pages lacked content. Made a design canvas first (the Design artifact), then built: the pinned section, a route that draws between sections, word-by-word headings, tilt, and three demos that became real controls. Then critiqued every page from screenshots (26 of 40; no help, about, privacy, 404 or error pages existed) and filled them.

Mistakes and fixes: the first phone version of the pinned section hid its heading under the nav, because three full cards do not fit a phone screen; now only the current step shows its text. New CSS rules silently did not appear in the dev server's stylesheet three times (the production build had them every time), so browser checks ran against `npm run start`; a `@media (max-width: 47.99rem)` block in particular never compiled in dev and `(width < 48rem)` did. The word-by-word headings lost their spaces (the space sat inside the mask); fixed by moving it outside. My help text called visibility "the IIUC community" and "public"; the code's own labels say a public profile is readable even by visitors who are not signed in, so the text now says that. The dashboard said "You are a verified IIUC student" on every sign-in; the owner pointed out it was not needed, so it greets by name. `e2e/verify.py` asserted the old headline and was updated.

Checked: lint, typecheck, 308 unit tests, production build, `landing.py` 31 of 31, `ui_audit.py` 0 problems on 21 routes (now including `/about`, `/help`, `/privacy` and a 404), pinned-section check (desktop, phone, reduced motion), 19 interaction checks on the landing page, 14 checks on the signed-in motion. Looked at screenshots of the new and rebuilt pages. Not checked: real phones, Firefox and Safari, `e2e/verify.py` against the new headline (edited, not run), the other signed-in scripts, the impeccable motion reviewer, and the jobs type filter with a non-trivial data set. Evidence: `docs/evidence/2026-12-02_content_motion_checks.txt`, `docs/evidence/ui/content-*.png`.

## 2026-12-02 (night) — Buttons removed, sense check of every page (D-041, D-042)

The owner asked for the "See the globe" link and the "Pause motion" button to go ("makes no sense") and for a full sense and ambiguity check of every page. Removed both and their tests. Then dumped the visible text of about 50 page states with a script and read all of it. The biggest finding was a claim, not a typo: the landing page and the account pages said members are "checked against IIUC records", which nobody here can do. Others in D-042.

Mistakes and fixes: my own earlier copy was among the problems (the 404 page said "where most people were headed", with nothing behind it; the About page said "the three" with no referent). Removing the Pause button reopens the accessibility gap D-036 had closed, which D-041 records instead of hiding.

Checked: lint, typecheck, 308 unit tests, production build, `landing.py` (0 failed, with the new no-buttons checks), 19 landing interaction checks, the pin check, the signed-in motion checks, `ui_audit.py` 0 problems on 21 routes; re-dumped the text and confirmed 21 old phrases are gone. Not checked: real phones, `e2e/verify.py` (edited earlier, never run), the reset-password page with a valid token. Evidence: `docs/evidence/2026-12-02_sense_check_runs.txt`.

## 2026-12-02 (night) — Search typo fixes (D-044) and semantic search (D-045)

The owner said the search should still show the best match when a word is spelt a little wrong, and asked for AI features. Tried about 30 realistic typos against the hosted demo data first. Two real faults: a swapped pair of letters in a word under six letters found nobody ("bkahs", "dahka"), and a near-miss in a name outranked the right word in a skill ("postgre" put a member named Poster first). Fixed both in the SQL (D-044). Then brainstormed with the owner (semantic search, Supabase gte-small, one hybrid box), wrote a spec and a plan, and built it (D-045).

Mistakes and fixes: my first pgTAP run was stopped by the owner and I had to confirm it had left nothing behind (it had not). The first test run after the fix showed 9 failures that were only the demo members being in the database; re-run with them hidden in the rolled-back transaction. A batch of 25 profiles hit the free tier's compute limit (WORKER_RESOURCE_LIMIT), so the function takes 5 at a time. The evaluation script first counted relevant results beyond the top ten; fixed before it ran. I had guessed a similarity threshold of 0.8; the data said precision peaks at 0.70 to 0.78, but a noise check (short and name-like queries) showed 0.78 pulls in unrelated people, so 0.8 stays and the choice is recorded with the reason. The spec said a daily cron would refresh stale profiles; that needs a key nobody has set, so the Edge Function does the writing and the directory page triggers it in the background.

Checked: see D-045. Not checked: `e2e/search.py` with a meaning-only query, the profile-save path by hand, a production build, a real phone. Cleaned up: the throwaway test account and 64 synthetic profiles are deleted; the 16 demo members have embeddings. Evidence: `docs/evidence/2026-12-02_semantic_search_eval.txt`.

Later that night: ran the semantic search against the demo members with a throwaway account and found it loose on sparse profiles ("teacher" returned eight people, mostly students and a blank profile). I first proposed a higher threshold, then rejected my own proposal on checking the evaluation numbers (0.82 loses a third of P@10) and fixed the cause instead: blank profiles get no embedding and meaning-only rows are capped at 10 (D-046). "teacher" now returns 3. Residual looseness on short demo texts remains and is recorded. Test account deleted.

## 2026-12-02 (late) — "ai" showed unrelated people; centred match (D-047), search box (D-048)

The owner searched "ai" and saw people with no link to it, and asked whether the search box disappearing during loading was right (it was not). First checked the cause instead of guessing: keyword search returned nobody for "ai", so every row was a meaning match, scoring 0.79 to 0.84, with a law student at 0.797. The older evaluation set had been deleted, so wrote 64 labelled demo members (also the extra demo data the owner asked for) and a new evaluation that counts irrelevant rows as well as relevant ones; the old P@10 ignored them. A margin below the best score lost too much recall; changing the embedded text did nothing measurable; centring the vectors helped most. Applied it as a migration, with the offline numbers matching the real function exactly.

Mistakes and fixes: a first migration failed because `avg(vector)` lives in the `extensions` schema and the function has an empty search path (nothing was half-applied). A throwaway user inserted straight into `auth.users` could not sign in ("Database error querying schema"); signing up through the API and confirming by SQL worked. Seeding a mentor's decision needed the mentor's `auth.uid()`, set with `set_config` in a do block.

Checked: see D-047 and D-048. Not checked: a real phone, `e2e/search.py`, the live site, a production build. Cleaned up: the throwaway evaluation account is deleted at the end of this session; the demo data stays for testers.

## 2026-12-03 — Three-frame animation, smooth motion everywhere (D-049)

The owner sent a screenshot of the line between two landing sections: it played in three frames. Measured before changing anything: each 100px wheel jump moved its progress from 0.16 to 0.44 to 0.75 to 1. Eased the scroll-driven values, and while there found the dot 10px off the line (a margin doubled by `offset-path`) and a hard edge in the glow below. The owner then asked for the hero transition's smoothness across the site, so added wheel gliding and softer transitions.

Mistakes and fixes: the dev server kept serving the old stylesheet after the edit, even after a restart, so the first dot check failed; verified against a production build instead. Cause of the stale CSS not investigated.

Checked: see D-049. Not checked: the owner's laptop, real devices, other browsers, signed-in pages, the live site.

Later: the owner asked for the route line to be slower. Widened its scroll range (see the D-049 follow-up). The dot check in `landing.py` had repeated the old formula and passed only because the curve is 0.5 at 0.5; it now tests an off-centre point. Checked: lint, typecheck, 335 unit tests, build, `landing.py` 0 failed. Not checked: the owner's laptop, the live site.

## 2026-12-03 — The landing page's energy on every page (D-050)

The owner asked for all pages to match the landing page. Proposed upgrading shared parts in four steps and stated the freeze risk; approved. Built the shared layer and the demo pages first and pushed them, then the public, account and remaining pages.

Mistakes and fixes: the full audit found two problems on the first pass: the dashboard overflowed sideways on narrow screens (a side-entry reveal), fixed by clipping the shell; and the count on the active job filter failed contrast (older styling, now visible with more demo data), fixed by removing its opacity. The audit account `e2e-ui-audit@example.com` was found still in the development database from 27 Nov, with the admin role.

Checked: see the evidence file. Not checked: the four signed-in flow scripts, real devices, other browsers.

After the checks: the repository is public and `e2e/ui_audit.py` holds that account's password, on the database the live site uses, so anyone could have signed in as an admin. Demoted it to member and banned it (reversible; not deleted, since this session did not create it). Whether it was used by anyone else before this was not investigated. Seven other `e2e-*` accounts remain, none admin.

## 2026-12-03 — A different drawing for each page (D-051)

The owner said the same curve repeated everywhere, twice on sign-up. Proposed a page-by-page table; approved. Replaced the repeated mark with per-page drawings, gave the landing gaps three shapes, and removed the line from empty states. Mistake and fix: the first orbit was lopsided because the arc end points did not lie on the ellipse's axis. Also ran an impeccable audit and design review of all pages (`docs/evidence/2026-12-03_audit_and_critique.md`), on the code as it was before this change.

## 2026-12-03 — First-priority review findings fixed (D-052)

Wrote `e2e/review_p1.py` first: on the old build 3 strangers' sessions were listed for an admin, one tap approved the test applicant and a nonsense search counted "1 member". Fixed and reran. Mistake: one of my checks counted the profile to-do list beside "Coming up" and so failed on correct code; narrowed it. Did not raise the search floor, because the 2 December evaluation shows it costs about half the real matches. Hid test profiles and closed test jobs instead of deleting them.

## 2026-12-03 — A reviewing admin can now be deleted (D-053)

Wrote `012_reviewer_deletion.test.sql` first; 3 of 8 failed with the error seen during the cleanup. Replaced the guard function; 8 of 8 pass. Two storage assertions in `002` counted every file in the bucket and now count only the test's own, because the shared database holds other uploads.

## 2026-12-03 — Freeze lifted; sections renamed (D-054)

Wrote `e2e/names.py` first: 21 checks failed on the old names, 0 after the rename. `landing.py` then crashed because it still looked for the "Explore" button; fixed the script and it passed. Updated the user-test kit where it named the sessions page.

## 2026-12-03 — Directory filters (D-055)

Tests first: 013 (database) and the unit tests failed before the code existed. The first run of 013 after the migration passed 20 of 22 because the test people had no profile text and so no meaning vector. Search without filters is unchanged: the evaluation output and the result fingerprints for 20 queries are identical before and after. The browser check first failed on its own mistakes (wrong card selector, a mentor search with no matches). Found that signed-in page bodies are not shown with JavaScript off, so that part of the design is not met.

## 2026-12-03 — People renamed to Network (D-056)

The owner did not like "People". Changed `e2e/names.py` first (5 checks failed), then the labels (0 failed). The CI database job on the filters commit passed all 12 pgTAP files, 439 tests.

## 2026-12-03 — Forms redesigned (D-057)

The owner asked for better forms, saw a design, then said to build it and change nothing but the forms. Wrote `e2e/forms.py` first; it records every field, so the old and new forms could be compared: the only difference is the job type, now four radio buttons. Mistakes and fixes: the first run after the change failed 12 checks because the dev server was serving old styles after a build (cleared `.next/dev`); screenshots showed the "Add this window" button wrapping out of line, an unstyled CV button and a cut-off "No file chosen" on phones, which the checks had not caught. A review before pushing found one more: the section dividers were chosen by tag, so one was missing and a stray one appeared with errors; added a check, saw it fail, fixed the selector. Evidence: `docs/evidence/2026-12-03_forms_checks.txt`.

## 2026-12-03 — The rest of the forms design (D-058, D-059)

The owner asked for the skipped design pieces and, midway, to keep the test accounts instead of remaking them. New checks first: 19 failed on the old forms. Mistake and fix: adding the tag changed three link labels, which the next run caught; that run also lost its network, so it was stopped and repeated. Evidence: `docs/evidence/2026-12-03_forms_boards_checks.txt`.

## 2026-12-04 — Verified groups designed (D-060)

The owner asked for events, workshops, a feed, a helpline and secure messaging for batches and sections. Compared it with the 3 December roadmap: most was there; group chats were not, and the app stores no section. Looking at the development database showed why groups come first: `CSE` and `cse` side by side, and a batch of `2022` among 45 and 55. Wrote the spec; no code. Checking the existing migrations changed the design twice: new claim rules must be an insert trigger, because a check constraint would break the reviewer deletion fixed in D-053, and student IDs need one letter case, because today two accounts could hold the same ID in different case. The second was found by reading, not by a test.

## 2026-12-04 — Verified groups built (D-060)

Tests first: file 015 was pushed without its rules and failed 8 of 11 in CI, then passed with them. Mistakes and fixes: CI caught a type error in `lib/groups/section.ts` because only lint and unit tests had been run locally, so typecheck now runs on every step. The plan miscounted the old test claims (14, really 13). The first browser runs all passed on a database that did not have the claim rules yet, so they proved nothing about them; a review before the release pointed this out, and `e2e/verify.py` was run again with the rules on. The plan expected the search evaluation to stay identical and it did not: rewriting three unlabelled demo members moved the average that scores are measured from. The member with batch `2022`, which helped start this work, turned out to be our own test account. Evidence: `docs/evidence/2026-12-04_verified_groups_checks.txt`.

## 2026-12-04 — Events and workshops designed (D-061)

The owner chose admin approval for every event over the recommended split by audience. Wrote the spec; no code. Reading the existing code changed it: one batch announcement could use the whole daily email limit, so those notices stay in the app; and a member whose section is corrected must lose their seat and, as organiser, their view of the names, or a correction would leave them inside the other section's event.

## 2026-12-04 — Events and workshops built (D-061)

Tests first: file 016 was pushed without its tables and failed, then the migration failed twice in CI before it passed, which is why it went to CI before the hosted database. The first fault was in PL/pgSQL: an `if` ends at the first `then` outside brackets, even one that belongs to a `case`. The second was in the test, which made graduates without the pending step. The browser script failed once because it waited for a sentence that the form always shows, so it typed while the server was still answering. A review before the release found that one check could never fail and that four of the five lists had never been opened; both were fixed and the script run again. A broad `git add e2e` nearly put an old local log into this public repository; files are now added by name. Evidence: `docs/evidence/2026-12-04_events_checks.txt`.

## 2026-12-04 — Events tasks in the user-test kit

Added E1 (join a get-together) and E2 (organise one) to the cards, observer sheet, results sheet and `sus_score.py`. The kit was also behind the site: the claim form now needs a batch, a section and an ID, so each card carries made-up ones, and old dates and the lifted freeze are gone. The scorer was run on invented rows kept outside the repository. Nobody has tried the cards; the timings are estimates until a practice session.

## 2026-12-04 — Closing the loop (D-062)

A review of the whole plan found that several flows stopped halfway, so this came before any new feature. The database part went to CI first. The independent review before the release found two faults that my own 51 tests had missed. The daily email limit counted notices, and a member can delete those, so the limit now counts a separate log. Approving a graduate wrote back the batch from the claim, which could undo a correction made while it waited. Both got a failing test before the fix. A screenshot then showed a "Cancel session" button on a session that was over; no check had looked for it. The email sender answers correctly but has not sent a real email. Evidence: `docs/evidence/2026-12-04_loop_checks.txt`.

## 2026-12-04 — Old files are really deleted (D-063)

The deletion of ID documents had been written and unit-tested on 22 November and had never run, because two settings were missing on the host. Passing tests hid that. Moving it beside the email sender removed the settings. The first version of the new job could still fail silently, since the database only queues the call and records "succeeded"; the review caught it, so the function now reports back and admins are warned. The first real run was kept to three test files. Evidence: `docs/evidence/2026-12-04_purge_checks.txt`.

## 2026-12-04 — One list of work, and the first three tasks of phase A (D-064)

The plans of the day were cut to one list, `docs/plan/Tasks.md`, with small tasks that each name their proof. Built from it on a branch: no more public profiles (A1, A2) and suspending a member in the database (A3). The design said that a new status would be enough, because every rule asks for a verified one. Reading the rules showed that it was not: those that ask only "is it yours?" would have let a suspended graduate read applicants' CVs, open a job again, or change the name that had been checked. One more policy on each of those tables closes them. The browser check for the privacy texts first failed because it did not read closed answers, which had also let another check pass without looking.

## 2026-12-04 — Suspension on the screens (A4, A5, D-065)

An admin suspends and lifts on the member's page, and a suspended member is sent to one screen with the reason. Writing the privacy text found a fault: it promised that a member is not told which admin it was, while two records they could read through the database held the admin's id. Three checks were added and seen failing before the migration was changed. The screens needed the new migration, which must not reach the hosted database yet, so the browser script now runs on GitHub against a throwaway database.

## 2026-12-04 — Reports, and closing a job (A6 to A8, D-066)

The tests for the database were written first and the migration passed them on its first run. Two gaps in the design showed while writing the tests: a poster could have opened a closed job again, and could have changed or deleted it before an admin read the report. A closed job now stays closed, and a report keeps a copy of the text. The four admin forms (suspend, lift, close a job, close a report) are now one form and one server function. The browser run failed once, through two faults of the script.

## 2026-12-04 — Deleting an account, and the rules (A9 to A11, D-067)

The tests were written first; the migration and the new browser steps both passed on their first run. One detail decided the shape of the function: a wrong password has to be an answer and not an error, because an error undoes everything in the transaction, also the count of tries. Earlier work paid off, since events, seats and the logs already knew what to do when an account goes. Still open is whether the sign-in provider asks for the old password before it sets a new one; if it does not, an open session could get round the password check.

## 2026-12-04 — Phase A checked as a whole (A12, D-068)

A reviewer that had not built the code found one blocking fault: suspending someone with an open claim let them read which admin it was. It also asked whether a wrong password could be tried without being counted. That was not proven, but it was possible in principle, so the function was split in two. A second agent then attacked the running app with its own script and found no fault. Its first run was mostly empty, because its made-up jobs broke a rule on text length; a check that passes on missing data proves nothing. Running all the older browser scripts took longest. Five of them stopped, none because of a fault in the app: four had wording from before the forms changed, and one demo file had an error. Evidence: `docs/evidence/2026-12-04_phase_a_checks.txt`.

## 2026-12-04 — Phase A released (A13)

The database went first, because the old site runs on the new database but not the other way round. The stored migrations were compared with the tested files by checksum, since they are sent as text. Reporting, suspending and lifting were then tried on the hosted database in a transaction that undoes itself, so no made-up report stayed behind. The release went out without a contact address for suspended members, which only the owner can choose. Evidence: `docs/evidence/2026-12-04_phase_a_release.txt`.

## 2026-12-04 — The testing kit rehearsed and shortened (T1.1, T1.2, D-069, D-070)

The kit had been written in November and never walked. Two cards could not be done at all, and nothing in the repository made the accounts it asked for. A script now does every card as a student and as a graduate, with the observer's part in between. It also showed that a graduate needs a meeting link to accept, so the card gives one. Faults of the site that people may or may not notice are listed in the kit and left alone until the first test.

Mistake, ours: eight old test accounts were still on the live site's database, seven with passwords that are written in this public repository. A note from 3 December already said to disable them, and nobody did. They are locked now. A note is not a task: this one should have gone on the list on the same day. Evidence: `docs/evidence/2026-12-04_testing_kit_checks.txt`.

## 2026-12-04 — The bibliography checked (D7)

The list of the first plan called itself "confirmed". All 35 sources exist, but 14 had a wrong author, title, journal or DOI, and 14 do not fit what was built. One source had been cited for the opposite of what it found. The worst was a figure: the 27.8% in the problem statement is the share of unemployed people who are educated youth, and the plan and the proposal both called it an unemployment rate. Some press reports mix up these figures too, so only the World Bank's own report settled it. The statistics bureau's site has a faulty certificate, so the Labour Force Survey 2024 was not read; a person has to open it. Lesson: a reference that exists is not yet a reference that is right. Evidence: `docs/evidence/2026-12-04_bibliography_registry.txt`.

Later the same day the owner ran four prompts in Perplexity and 14 papers were added, for identity checks, rules in the database and slow phones. All the papers it listed exist. It left out some of the best for want of a DOI, which the registry had. The studies on verified marks mostly found no effect, so the report may claim that the check controls who gets in, not that the mark creates trust.

The Labour Force Survey 2024 was found and read. The bureau's page is empty in Bangla and lists the report only in English, so the link first given to the owner was useless; it should have been opened before it was sent. The report is a scan, so its tables were read as pictures. 13.5% and 885,000 are right, "nearly three times the national average" is not (about 3.7 times), and the press's two national rates come from two definitions.

## 2026-12-05 — Ten more answers checked

Ten Perplexity answers were checked and 33 sources added. Three things the plan took for granted were wrong. IIUC already has an alumni site with a directory. AANSU Global, for North South University, already checks its members and lets them choose who sees their profile. And contacts are not simply good: in Bangladesh jobs found through them went with lower pay. One paper describes nearly the same short mentoring as ours, with engineering students; its difficulty was keeping them active. The plan's 20 search queries may be too few.

## 2026-12-05 — The last five answers checked

23 more sources, the foreign alumni products and the rules of the free plans are in. The most useful find is a survey of 72 universities in Bangladesh: 67% had an alumni association in 2017, so "most networks are informal" cannot be written. Graduway's help pages show a limit on mentoring requests, which our plan treated as our own idea. What is left to claim is narrower: fixed times, expiry and double-blind feedback together, with tested rules. Perplexity quoted two help centres that cannot be opened (one is gone, one needs a login), so those quotes were not used. It also described one paper wrongly. Vercel's free plan is for non-commercial use only, and Supabase's has no backups; both belong in the limitations.

## 2026-12-05 — Not waiting for the dates

The owner asked to go on from one job to the next. The closing date on jobs went in with the database first. Its first red run was a fault in the test, not in the rule: the made-up graduates lacked the affiliation that posting asks for. The made-up open times turned out never to run out, because a nightly job makes them; only the events did, on 20 December.

Large text was worse than the audit said. After nothing ran off the screen any more, a look at the screenshots showed "Notifications" and "Welcome" broken in the middle, which no check had asked about. The check does now. Twelve assertions written for unguarded rules went into the project; one of them does not fail when its policy is opened, because a second rule guards the same thing.

## 2026-12-05 — Released

The closing date, the later events and the large-text fixes went live on the owner's yes. The database change went first, because the new screens ask for the new column. Before the new tests ran on the shared database, one of them had to be narrowed: its setup rewrote every session and event there, harmless in a rolled-back run on an empty copy, not something to run beside other rows.

## 2026-12-06 — A review of the frontend

Asked to review and fix the whole frontend in one pass. The public pages were already in good shape: nothing overflowed at any width. What was left was small and real: no way to skip the header on public pages, a few links too narrow for a thumb, two kinds of badge that looked the same, and a landing page that printed mostly blank. The signed-in pages could not be seen without sending a password to the live database, so they were only read, and that is a gap to close in CI.

## 2026-12-06 — The admin overview and record

The Master File's "audit trail" had no screen. Reading the triggers first changed the design: a verified student whose graduate claim is refused leaves no row in the status log, so the log alone would have hidden refusals. The new database test passed at once, because the rules already existed; it only counts because eighteen planted faults each stopped it. The browser script is written and has never run.
