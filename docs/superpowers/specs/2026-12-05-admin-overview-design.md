# Admin overview and audit trail: design on one page (task C4a)

**Status: proposed on 5 December 2026. Not approved, nothing built.**

## Problem
Admin work sits on five pages reached from five links on Home. The Master File makes "Admin console: verification queue, audit trail" a Must. The queue exists; no screen shows the trail.

## `/admin`, the overview
- Waiting first: members to verify, events to check, open reports, each with its number and a link.
- Then suspended members (number) and the student directory.
- The five latest verification decisions and a link to the whole record.
- A number that could not be loaded says so. It never shows as 0.

## `/admin/audit`, the record
Read only, newest first, 25 to a page with "Older", one view at a time:

| View | Table | A line says |
|---|---|---|
| Decisions (opens first) | `verification_requests`, approved or refused | who was decided about, the claim, approved or refused, which admin, the note, when |
| Status log | `verification_events` | each change of a member's status: verified, refused, withdrawn, suspended, lifted. Email confirmations, claims sent and rows from the made-up data are left out |
| Suspensions | `suspensions` | suspended or lifted, whom, which admin, the reason |
| Sections | `placement_events` | old and new batch and section, why, which admin |
| Events | `event_decisions` | event, approved, rejected or cancelled, the reason. **Not who decided** |

Two views for verification, because neither table is complete. A refused graduate claim from a verified student changes no status, so it is only in Decisions. Decisions are deleted with the member's account; the log keeps its rows without the name.

## Who may read
- **No database change.** Each page sends a non-admin to Home, and the existing Row Level Security gives a non-admin at most their own rows (none from `suspensions`). The pages use the signed-in admin's own access, no service key.
- Neither page queries written help (`help_requests`, on branch `sprint-help`); its test `024` checks that admins read none.

## Screens and files
- States: a skeleton while loading, an empty sentence per view, a message if loading fails. Cards, no wide tables, usable at 375 px.
- Home keeps its five links and gains "Admin overview". Only the `adminLink` block of `dashboard/page.tsx` changes, away from the lines `sprint-help` edits.
- New: `app/(app)/admin/page.tsx`, `app/(app)/admin/audit/page.tsx`, `lib/admin/trail.ts` (rows to sentences, page position).

## Done when
1. An admin sees on `/admin` the same numbers as on Home, and every link opens.
2. A verified claim, a refused one, a refused graduate upgrade, a suspension and a lifting each appear in the right view, in plain words, with the admin's name where the table has it.
3. A line about a deleted member reads "A member who has left".
4. "Older" shows the next 25 with none lost or repeated, also when many rows have the same time.
5. A student, an unverified member and a visitor reach neither page.
6. pgTAP `025`: an admin reads all five tables, a member only their own rows, nobody `event_decisions.actor_id`. These rules exist already, so each check is seen to fail on a planted fault.
7. Vitest for `lib/admin/trail.ts`, written first and seen failing. A browser script covers criteria 1 to 5 at 375 px with axe, and both pages join `e2e/ui_audit.py`.

## Order of work (branch `sprint-admin`)
Tests for the wording and paging, then the logic; pgTAP; overview; record; browser script; `reviewer` and `qa`; records and decision D-075. Release only on the owner's yes, after or apart from written help.

## Yours to decide
1. **Home.** Proposed: keep the five links and add one. Replacing them with one link is tidier, but means changing four browser scripts and one line of the testing kit before the first test.
2. **Who approved an event.** The database lets no one read it, admins included, because organisers sign in with the same database role. Showing it needs a new admin-only database function, so a change to the hosted database. Proposed: leave it out.
3. **Time.** My estimate is about a day, taken from the 20 days before features stop on 25 December.
