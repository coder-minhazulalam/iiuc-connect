# Safe to open: reports, suspension, account deletion, privacy and a real database

Step 2 of the plan review of 4 December 2026 (D-064). **Part A approved by the owner on 4 December 2026 in the smaller form below; progress is in `docs/plan/Tasks.md`. Part B (section 6) comes in phase B, and switching the address needs its own yes.**

## Problem

The site is about to get real students and graduates, and today:

- a member who meets harassment, a fake profile or a scam job has nobody to tell;
- an admin can cancel an event, but cannot stop a member or take down a job;
- nobody can delete their own account (the privacy page says so);
- the profile setting "Everyone, even visitors" makes a student's details readable by anyone on the internet, outside the site's own rules. No page needs it and nobody uses it (0 of 85 accounts);
- real people would share one database with 70 made-up members, test accounts whose password is public, and every experiment.

## Two parts, released separately

**Part A** is the safety code (sections 1 to 5). **Part B** is the real database (section 6). Part A goes first, because part B copies it.

## 1. Reports

- Verified members can report a **member, a job or an event** they can see.
- They choose a reason (harassment or threats; false identity; spam or scam; offensive content; something else) and may add up to 1,000 characters. "Something else" needs text.
- The reported person is never told who reported them, or that a report exists.
- One open report per person per thing, and at most 10 a day.
- Admins get a notice and an email (at most one an hour, as for verification) and a queue at `/admin/reports`, linked from Home with the number waiting. An admin never sees reports about themselves, and nobody decides their own report.
- An admin reads the report, acts where the thing itself is (suspend the member on the member page, cancel the event, close the job, which is new for admins), and closes the report with a private note. The person who reported is told that it was looked at, not what was done.

## 2. Suspension

- An admin suspends a member from a report or from the member's page, with a reason that the member can read. Admins cannot suspend themselves or another admin.
- **How:** a new verification status, `suspended`. Every rule in the database already asks for a verified status, so a suspended member loses access and disappears from search, lists and mentoring without changing each rule. Rules that ask only "is it yours?" get one more policy that shuts a suspended member out (found while building A3).
- **At once:** their open claims, mentoring requests, coming sessions and events are cancelled and their jobs closed. The other people get the notices that exist today. They cannot reopen a job or send a new claim.
- They can still sign in. They see only that they are suspended, why, and whom to contact.
- An admin can lift it, with a note. The earlier status returns; what was cancelled does not.
- Every suspension and lifting is kept in a list that cannot be edited.

## 3. Deleting your own account

- **Profile → Delete account** lists what goes, then asks for the password. The database itself checks the password (5 tries an hour), so a stolen open session is not enough.
- Coming sessions and events are cancelled first, so the other people are told. Then the account, profile, claims, jobs, applications, sessions and feedback are deleted. Files follow in the nightly job, within two days. It cannot be undone.
- Kept without a name: the log of verification decisions, and past events they organised.
- Refused for the last admin. A suspended member must ask an admin, or deleting and signing up again would undo the suspension.
- The official student directory is the department's record and is not touched.

## 4. Privacy option

"Everyone, even visitors" is removed. Two choices stay: **Verified IIUC members** (the default) and **Only me**. Visitors lose all access to profiles in the database, not only on the screens. The privacy, About and help pages and the landing page change with it.

## 5. Rules page

A short public page, `/rules`: be who you say you are, be respectful, no spam or paid schemes, keep section events inside the section, what happens after a report. Linked from sign-up ("By creating an account you agree to the rules"), the footer and the report form. Claude drafts it; the owner and supervisor may change it.

## 6. A real database

| | Address | Database |
|---|---|---|
| Real site | `iiuc-connect.vercel.app` | **New** free Supabase project in Singapore, empty |
| Test site | a second free Vercel project, about `iiuc-connect-demo.vercel.app` | The present one, with the made-up people |

- The test site shows a band, "Test site. The people here are made up", on every page. User testing happens there. Development and browser scripts keep using its database.
- Claude creates the projects, runs all migrations, deploys the three functions, sets the job secrets and points the addresses.
- **Only the owner can do these, in the new project's dashboard (about 20 minutes; Claude writes the exact values):** the site address and redirect links, the two email templates, the Gmail sender for sign-up emails (without it, Supabase emails only the project's own team), `GMAIL_USER` and `GMAIL_APP_PASSWORD`, and leaked-password protection if the plan offers it.
- The real address is switched only after a sign-up on the new database has worked from start to finish. Going back is changing two settings and redeploying.
- The four real people with accounts today sign up again. Nothing is copied.
- The real student directory goes only into the real database, through the admin page, never into the repository.
- Supabase's free plan has no backups and pauses a project after a week without use. Claude adds a written routine for a weekly copy, kept off the repository.

## Database changes (approval covers these)

- `verification_status` gains `suspended`. `notification_kind` gains `report_waiting`, `report_closed`, `account_suspended`, `account_restored`.
- New tables: `reports`, `suspensions` (append-only, with the earlier status), `private.deletion_attempts`. All have row security; members read only their own suspension reason; nobody but admins reads reports.
- New functions: `send_report`, `close_report`, `suspend_member`, `restore_member`, `delete_my_account`. Each checks its caller.
- `profiles`: the visitor policy and visitors' right to read are dropped; `public` is refused as a visibility.
- `jobs`: a suspended member cannot make a job active.

## Screens

They follow the present design, at 375 px first: report form (member, job, event), `/admin/reports` (waiting, empty, closed, error), suspend and lift on the member page for admins, the suspended screen at `/verify`, `/profile/delete`, `/rules`, the test-site band.

## Acceptance criteria

1. A verified member can report a member, a job and an event; an unverified or suspended one cannot, nor someone who cannot see the thing.
2. No one but admins can read a report. The reported person cannot find out who reported or that a report exists; an admin cannot see or close one about themselves.
3. A second open report on the same thing and an eleventh in a day are refused, in plain words.
4. Suspending removes the member from search, lists, mentoring and events, cancels what is coming and tells the other people. The suspended member reads the reason and can reach nothing else of other members', also when calling the database directly.
5. Lifting brings back the earlier status. Neither action is possible for a member, on oneself or on an admin. Both are on the list.
6. Deleting with a wrong password changes nothing, and the sixth try in an hour is refused. With the right one the account, its rows and, after the nightly job, its files are gone, and people with a coming session are told.
7. The last admin and a suspended member cannot delete their account.
8. A visitor with the public key can read no profile. The setting offers two choices.
9. `/rules` is linked from sign-up, the footer and the report form.
10. The real site works from sign-up to a verified member on the new database, which holds no made-up person. The test site says that it is one.

## Out of scope

Blocking one member (there are no messages yet; it comes with them), automatic filters, appeals inside the site, downloading one's data, suspending for a set time, paid plans or an own domain.

## Risks

- Deleting an account removes shared sessions and their feedback for the other person too. Thesis figures should be exported before testing ends.
- One admin alone cannot handle a report about themselves. Keep at least two admins on the real site.
- Reports hold accusations about people. They go when the reported account goes, and closed ones after 12 months.
- The rules and the consent wording have not been seen by the supervisor.

## Tasks

1. Migration and pgTAP tests (reports, suspension, deletion, visibility), red first. 2. Report form and admin queue. 3. Suspend, lift and the suspended screen. 4. Account deletion. 5. Privacy option, rules page, wording. 6. Browser script, one `reviewer` run, one `qa` run, then the owner's approval to release part A. 7. New project, test site, band, owner's settings, a sign-up from start to finish, then the owner's approval to switch the address.

Estimate: part A 3 to 4 working days, part B 1 day plus the owner's settings.
