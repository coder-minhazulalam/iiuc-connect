# Events and workshops: design

Date: 4 December 2026 · Decision: D-061 · Status: approved by the owner on 4 December 2026. Plan: `docs/superpowers/plans/2026-12-04-events-workshops.md`. Built and released the same day; evidence in `docs/evidence/2026-12-04_events_checks.txt`.

## Goal

Let verified CSE members organise get-togethers and workshops for all of CSE, their batch or their section, with an admin checking each one first. Workshops become the main form of mentoring; one-to-one booking stays (D-060).

This is piece 2 of the build order in `2026-12-04-verified-groups-design.md`. After it comes the stop for user testing.

## Decided by the owner (4 December)

Any verified member may create an event for any audience they belong to. An admin approves it before anyone else sees it. The alternatives were: members create freely for their own batch or section, and only graduates and admins for all of CSE (recommended, not chosen); or only graduates and admins create at all. The cost of the choice is that events wait for an admin, and that admins of either gender read section events.

## What an event holds

| Field | Rule |
|---|---|
| Type | Get-together, workshop or other |
| Title | 3 to 120 characters |
| Description | 20 to 3,000 characters |
| Topic and speaker | Both required for a workshop, 2 to 120 characters each; empty otherwise. The speaker is plain text and need not be a member |
| Start and end | Entered and shown in Bangladesh time. The end is after the start, by at most 7 days. The start is at most 180 days ahead, and at least 24 hours ahead when sent (1 hour for an admin) |
| Place | Up to 200 characters |
| Online link | An https address, same rules as a mentoring link. At least one of place and link is required |
| Seats | Empty for no limit, or 1 to 1,000. The organiser does not take a seat |
| Audience | All of CSE, my batch, or my section |

The member sends only the *kind* of audience. The database copies the batch and section from their own verified record, so nobody can name a group they are not in. A member with no batch or a waiting section cannot choose that audience, and the form says why.

## Life of an event

| From | To | Who |
|---|---|---|
| (new) | Waiting | A verified member |
| (new) | Approved | An admin creating their own event, for an audience they belong to |
| Waiting | Approved | An admin, before the start time, and only if the organiser is still in the audience |
| Waiting | Rejected | An admin, with a reason of 5 to 500 characters |
| Waiting | Expired | The database, at the start time |
| Waiting | Cancelled | The organiser |
| Approved | Cancelled | The organiser or an admin, before the end time. An admin gives a reason |

Rejected, expired and cancelled are final. From a rejected or expired event the organiser can open a new form filled with the same details.

**After approval** the organiser can change only the start, end, place, link and seats. Type, title, description, topic, speaker and audience are fixed, so an approved event cannot be turned into another. A new start must be at least 1 hour ahead. Seats cannot go below the number already going; raising them moves the waiting list up. While an event is waiting nothing can be changed: withdraw it and send it again.

**Limit:** 3 events waiting or upcoming per member. Admins have no limit.

## Going and the waiting list

- A member of the audience taps "Going" until the start time. The button says that the organiser and admins will see their name.
- With no seat free they join the waiting list and see their place in it.
- When someone leaves or seats are added, the first in line moves up and is told.
- Joining, leaving and changing seats lock the event row first, so two people cannot take the last seat.
- **Leaving the audience.** If a member's verification is withdrawn, or their batch or section is corrected, their seat and waiting place in upcoming events they may no longer see are removed at once, and the next person moves up. Nobody stays on the list of the other gender's section after a correction.
- The organiser's rights (changing, cancelling, seeing the link and names) also need them to be in the audience still. If they are not, an admin can cancel the event.

## Who sees what

| What | Who |
|---|---|
| An approved event, how many are going, seats | Its audience |
| A cancelled event | People who could see it when it was approved; others cannot. An event cancelled while waiting: organiser and admins |
| A waiting, rejected or expired event | Organiser and admins |
| The reason an admin gave for rejecting or cancelling | Organiser and admins |
| The online link | People going (not the waiting list), organiser, admins |
| Names of people going and waiting | Organiser and admins |
| One's own place | That member |

Signed-out visitors and unverified members see nothing.

**Admins and section events.** To approve a section's event an admin has to read it, including its time, place and link, whatever their gender. This is the one exception to the section rule in D-060. The form says so when "My section" is chosen, and so does the privacy page. Limiting the check to admins of the same gender would need each admin's gender on record and at least one admin of each; it is not in this piece.

## Database

Two migrations, both additive, so the live site keeps working before the new code arrives. The first only adds the notification kinds, because Postgres cannot use a new enum value in the transaction that adds it.

**`events`**: the fields above except the link, plus `organiser_id`, the copied `department`, `batch`, `section_letter`, `section_gender`, `status`, `going_count`, `approved_at`, `reminded_at`, `created_at`, `updated_at`. Checks keep each audience kind's columns consistent.

**`event_links`**: `event_id`, `url`. A separate table because row security cannot hide one column.

**`event_decisions`**: the event, the admin or organiser, what they did (approved, rejected, cancelled), the reason and the time. Append-only like `verification_events`, and separate for the same reason as the link: the audience may read the event but not the reason.

**`event_attendees`**: `event_id`, `user_id` (together the key), `state` (`going` or `waiting`), `joined_at`. The line is ordered by `joined_at`, then `user_id`.

Row security on all four in the same migration. Members can read by the rules above and can write nothing directly; every change goes through a function:

| Function | Who | What |
|---|---|---|
| `create_event(...)` | Verified member | Checks the limit, copies the audience, saves event and link together |
| `decide_event(event, approve, note)` | Admin | Approves or rejects a waiting event |
| `update_event(event, start, end, place, link, seats)` | Organiser | The changes allowed after approval |
| `cancel_event(event, note)` | Organiser or admin | Cancels |
| `join_event(event)`, `leave_event(event)` | Audience; own place | Returns `going` or `waiting` |
| `event_people(event)` | Organiser, admin | Names and states, also of members whose profile is private |
| `my_place_in_line(event)` | Waiting member | Their number |

These run with raised rights, so each checks its caller first and file 016 shows each one refusing the wrong caller. The security advisor will list them as it does the four from D-060.

**Audience rule.** `private.in_audience` answers only for the caller. Its body moves to `private.member_in_audience(user, ...)`, and `in_audience` calls that with the caller. Both the announcement to a group and the removal of people who left it need the answer for someone else. File 014 must pass unchanged.

**Deleted accounts.** If an organiser's account is deleted, their waiting and upcoming events are cancelled and the people going are told; the rows stay without the name. Deleted members free their seats. A deleted admin's name is cleared from decisions without blocking the deletion (the fault fixed in D-053).

**Scheduled jobs** (`pg_cron`, as for mentoring): every 15 minutes, expire waiting events whose start has passed; every hour, remind people going to approved events that start within 24 hours, once per event. Changing the start to more than 24 hours ahead allows a new reminder.

## Notifications

Rows keep to the existing rule: a kind and a link, no names and no typed text.

| Kind | To | Also by email |
|---|---|---|
| `event_approved`, `event_rejected`, `event_expired` | Organiser | Yes |
| `event_changed` (start, end, place or link) | Going and waiting | Yes |
| `event_cancelled` | Going and waiting, and the organiser when an admin did it | Yes |
| `event_place_free` (moved up) | That member | Yes |
| `event_reminder` | Going, and the organiser | No |
| `event_new` | The batch or section, not the organiser | No |

CSE-wide events send no `event_new`; they show on Home. `event_new` and `event_reminder` are never emailed: the email job sends at most 100 messages a day (free tier) and one batch could use them all, while the job runs only once a day, too rarely for a reminder. The email job is not switched on yet; a large event's cancellation could also exceed a day's limit, and the rest would go the next day.

The email route holds its own copy of the notification sentences. It will import them from `lib/notifications/text.ts` instead, so the new kinds are written once.

## Screens

- **Events** (`/events`): upcoming events by date, with the choices All, Workshops, Going, Mine, and Past. Each card shows the type, title, time, place or "Online", audience, seats left, and "Going" or "Waiting". A "Create an event" button.
- **Create** (`/events/new`): one form in three parts (what, when and where, who). Topic and speaker appear only for a workshop.
- **One event** (`/events/[id]`): details, organiser, the Going or Leave button, the link for those going. The organiser also gets the change form, Cancel with a confirmation, and the names. If it is waiting or rejected, the status and reason are at the top.
- **Admin queue** (`/admin/events`): waiting events, soonest start first, with everything the member typed and the audience in words; Approve, or Reject with a reason. Linked from Home beside the other two admin links, with the number waiting.
- **Home:** the next three events the member can see, and a link to all. On phones this is the way to Events, because the bottom bar is full.
- **Mentoring:** "Upcoming workshops" above one-to-one booking, up to three, with a link to the Workshops choice and to create one.
- **Desktop menu:** Events between Mentoring and Jobs. Checked at 768 px, where the menu is tightest. The phone bar does not change.
- **Privacy and Help pages:** who sees an event, the link and the names, and that admins read section events.

Every screen has loading, empty and error states and is checked at 375 px.

## Tests

Written before the code.

- **pgTAP, new file `016_events.test.sql`:**
  - The other gender's section, another letter, another batch, an unverified member and a signed-out visitor can neither see nor join a section's event.
  - A member cannot create for a group they are not in, or with a waiting section; a fourth event is refused.
  - Nobody but an admin approves; a waiting event is invisible to its audience; rejecting needs a reason; a started event cannot be approved.
  - The link is hidden from the audience, from the waiting list and from someone who left, and shown to someone going.
  - Members cannot read another's place or the names, and cannot write any table.
  - The waiting list: full, next in line moves up, seats raised, seats below the number going refused.
  - A corrected section or withdrawn verification removes the seat and ends the organiser's rights.
  - Fixed fields stay fixed after approval. Each final state stays final.
  - Every notification goes to the right people and nobody else.
  - Expiry and reminders run once. Deleting an organiser, an attendee and a deciding admin works.
- **Last seat at the same time:** pgTAP runs in one connection and cannot show this. A script signs in two test members and calls `join_event` together, 20 times over, on an event with one seat; each time exactly one must be going.
- **Vitest:** form rules, Bangladesh time, notification sentences, seat and audience wording.
- **Playwright, new `e2e/events.py`:** create, approve, join, waiting list, change, cancel, reject and reuse; axe and width at 375 px. Runs with the lasting accounts of D-059, demoted straight after.
- Existing files 014 and 007, `e2e/names.py` (menu) and `e2e/notifications.py` where its accounts allow.

## Hosted database

Approving this document approves adding about six made-up events to `supabase/demo/`, and to the hosted database, so testers see a filled page: two CSE-wide, two workshops, one batch and one section event, with some members going. They belong to demo members, and `demo_cleanup.sql` removes them.

## Not in this piece

Comments and photos, payments and tickets, repeating events, inviting named people, co-organisers, attendance marking, calendar files, public events, asking for a workshop topic, and reporting an event (piece 3, safety; until then an admin can cancel any event).

## Limitations to state in the report

- Approval depends on an admin looking in time; admins get no notice beyond the number on Home.
- Admins of either gender read section events.
- Someone going can pass the online link on. It is hidden from others by the app, not protected by the meeting service.
- A speaker's name is typed by the organiser and is checked only by the approving admin.
- The place and the link can change after approval without a second check. Those going are told; admins are not.

## Time

About 3 days: 1 for the database and its tests, 1.5 for the screens, 0.5 for browser checks, demo data, records and the release.
