# Verified groups: design

Date: 4 December 2026 · Decision: D-060 · Status: approved by the owner on 4 December. Built and released the same day; departures are listed in `docs/evidence/2026-12-04_verified_groups_checks.txt`. Plan: `docs/superpowers/plans/2026-12-04-verified-groups.md`.

## Goal

Put every verified CSE member in the right groups, so that events, the feed and chats can later be limited to a batch or a section. Sections are single-gender and batches are combined, so a wrong placement would let someone into a space meant for the other gender. The database must make that impossible without both an admin's check and the official directory.

This is the first piece of the revised build order (last section). It adds no chat, feed or events.

## Facts from the owner (4 December)

- CSE only for now.
- A batch is a plain number: 45, 55.
- A section code such as `4DM` is the current semester, the section letter, then M (male) or F (female).
- A student never changes section.
- IIUC's official directory will confirm who is a student and in which section. The team does not have it yet.

Assumed, to confirm when the directory arrives: it has a section column, and section letters are single letters.

## Groups

| Group | Identity | Members |
|---|---|---|
| CSE community | department | Every verified member, graduates included |
| Batch | department + batch | Every verified member of the batch |
| Section | department + batch + letter + M or F | Verified members whose section the directory has confirmed |

The semester number changes every term, so it is accepted when typed (`4DM`) and thrown away. Batch 55 `1EM` and, later, batch 55 `2EM` are one group: "Batch 55, Section E (male)".

Groups are not rows in a table. Membership is worked out from the member's approved details, so there is nothing to join, leave or keep in step.

## Two checks

| Check | What it proves |
|---|---|
| ID card, reviewed by an admin (exists) | This person owns this student ID |
| Official directory (new) | This ID belongs to this batch and section |

The directory alone is not enough: student IDs are easy to guess, so anyone could type a classmate's.

**Rule: a section is only ever set from a directory row.** There is no way to type one in for a member, not even for an admin. If the directory is wrong or a student is missing, an admin imports a corrected row, and the section follows from it.

### What happens when

| Situation | Batch | Section |
|---|---|---|
| Claim approved, ID not in the directory, or no directory yet | As claimed | Waiting; section group closed |
| Claim approved, directory agrees | As claimed | Confirmed at once |
| Claim approved, directory differs | The directory's | The directory's. The admin sees both versions before approving |
| Directory imported later, agrees with a verified member | Unchanged | Confirmed automatically |
| Directory imported later, differs from a verified member's claim, batch or confirmed section | Unchanged | Unchanged until an admin presses "Use the directory's details" |
| Student missing from a later import | Unchanged | Unchanged. Imports add and correct; they never remove |

A member verified before this change has no claimed section, so the directory agrees with them when the batch matches. A member with no student ID on record cannot be matched and stays waiting.

Names are shown to the admin side by side but do not decide a match, because spellings vary. The admin has already compared the name and ID with the card.

A student who becomes a graduate keeps their section. A member whose verification is withdrawn loses access to every group; if approved again, their placement is worked out afresh.

## Database

One migration. Every table has row security in the same migration.

**`student_directory`** (new): `student_id` (primary key, stored in capitals), `full_name`, `department`, `batch`, `section_letter`, `section_gender`, `updated_at`. Admins can read it. Nobody can write to it through the API except by the import function.

**`member_sections`** (new): `user_id` (primary key), `section_letter`, `section_gender`, `confirmed_at`. The member and admins can read it. No API writes. A separate table, not columns on `profiles`, because the section reveals gender and row security cannot hide single columns.

**`placement_events`** (new): the member, the actor, the cause (`approval`, `directory_import`, `admin_applied`, `batch_corrected`), the old and new batch and section, a reason, the time. Append-only in the same way as `verification_events`. Readable by the member and admins.

**`verification_requests`**: new `claimed_section_letter` and `claimed_section_gender`. Required for students, optional for graduates, both or neither.

**New claims** are checked by a `BEFORE INSERT` trigger: department is `CSE`, batch is a number from 1 to 999 without leading zeros, the student ID is trimmed and in capitals, a student has a section. A trigger and not a `CHECK`, because a check would also run when an old, decided claim is touched by the foreign key that clears a deleted reviewer (D-053), and would block that deletion. The ID rule also closes a gap: today a direct API call could claim `c231226` while another member holds `C231226`.

**`profiles.batch`** stays text, so search and filters keep working, and gains a check for the same number format. `department` gets no check, so opening other departments later means changing only the claim rule and the form.

**Functions**

| Function | Who | What |
|---|---|---|
| `private.place_from_directory(user, actor, cause)` | Internal only | The only code that writes `member_sections`. Copies the directory's batch and section and writes the event in the same transaction |
| `import_student_directory(rows jsonb)` | Admin | Adds and corrects rows, all or nothing, then confirms every verified member the directory agrees with, except the admin running it, who could have written their own row. Returns counts: added, changed, unchanged, confirmed, needing attention |
| `directory_differences()` | Admin | Verified members whose details differ from the directory, or who are in it but still waiting |
| `apply_directory_placement(user)` | Admin, not for themselves | Uses the directory's details for one member |
| `correct_batch(user, batch, reason)` | Admin, not for themselves | Fixes a batch when the ID is not in the directory. Refused when it is |
| `my_groups()` | Verified member | The caller's own groups, and whether their section is waiting |

The approval trigger is changed to use the directory's batch when there is one and to call `place_from_directory`.

**The shared audience rule.** `private.in_audience(kind, department, batch, section_letter, section_gender)` answers whether the caller belongs to an audience of kind `community`, `batch` or `section`. Events, feed posts and chats will store these five values and call this one function in their policies. It is false for anyone not verified. It gives admins no special access; each later feature decides and states what its admins may read.

## Screens

- **Verification form** (`/verify`): department is shown as CSE and cannot be changed. Batch is a number. Section is one box that takes `4DM` or `DM`, with a hint: "As on your routine, for example 4DM. Only you, admins and your section's group can see it." Marked optional for graduates.
- **Admin queue** (`/admin/verifications`): under each claim, one line: "Matches the directory", "Differs from the directory" with both versions, or "Not in the directory. The section will wait." The checklist drops the instruction to check department against a typed value.
- **Admin directory page** (`/admin/directory`, new): the number of students held and the last import, a CSV upload, the result or the list of faulty rows, the differences with their button, and batch correction.
- **Profile page** (`/profile`): "Your groups", listing the community, the batch, and the section or "Waiting for confirmation" with one sentence saying why.
- **Privacy page**: what the directory holds, that it includes students who have not joined, who can read it, and who can see a section.

Each screen has loading, empty and error states and is checked at 375 px.

**CSV format:** a header row with `student_id,full_name,batch,section`; section as `4DM` or `DM`. At most 5,000 rows. If any row is faulty or an ID appears twice, nothing is saved and the faulty line numbers are shown. The file is read in memory and not stored.

## Protecting the directory

- It is real students' personal data. Ask the department for written permission before loading it, and keep that permission for the report.
- Only the four fields above are kept. Extra columns in the file are ignored.
- It never goes into the repository, which is public, nor into tests, screenshots or evidence files. `*.csv` under a new `private-data/` folder is ignored by git.
- The owner deletes it from the database when the project ends.

## Made-up directory for building and testing

A seed in `supabase/demo/` with IDs that start with `DEMO-`, so no real student can match one. `demo_cleanup.sql` removes these rows. Load the real directory only after they are gone.

## Existing data (changes the hosted database)

Approving this document approves these changes:

1. `cse` becomes `CSE`.
2. Demo members from BBA, Civil, EEE, English, Law and Pharmacy become CSE. Changed while planning: only the three such members in `demo_data.sql` have their text rewritten. The 64 in `demo_data_more.sql` keep theirs, because that text is the labelled set of the search evaluation (D-045, D-047). No demo member is deleted.
3. One verified student has batch `2022`. It is cleared, and an admin sets the right number with `correct_batch`.
4. On 4 December, 3 of the 25 verified students had a student ID on record. Demo students get `DEMO-` IDs. Any other member without an ID stays waiting.

Old verification claims are not changed; they are history.

## Tests

Written before the code.

- **pgTAP, new file `014_verified_groups.test.sql`:**
  - A male section's member is refused the matching female section, and the reverse; also another letter and another batch.
  - Anonymous, unverified, waiting and withdrawn members are refused section audiences. A waiting student still has the batch and the community.
  - No member can write `member_sections`, `student_directory`, `placement_events` or their own batch. No member can read another's section or any directory row.
  - A non-admin cannot call an admin function. An admin cannot place themselves.
  - Every row of the "What happens when" table.
  - An import with one bad row saves nothing. Importing the same file twice changes nothing.
  - Lower-case IDs, odd batches, other departments and students without a section are refused.
  - Events cannot be edited or deleted, and deleting a member or a reviewing admin still works.
- **Existing pgTAP files:** those that insert claims or odd batches get valid values. No assertion is weakened.
- **Vitest:** section parsing (`4DM`, `dm`, `10EF`, refused forms), batch, the claim rules, CSV reading.
- **Playwright, new `e2e/groups.py`:** claim with a section, approve as waiting, import, see the group confirmed; a difference resolved by an admin. `e2e/verify.py` is updated for the form.
- Security advisors after the migration; lint, typecheck and unit tests before the push.

**Known gap while releasing:** between applying the migration and the new site going live (a few minutes), the old form's claims are refused with the normal "try again" message. No claims were waiting on 4 December.

## Not in this piece

Events, feed, chats, lists of who is in a group, a class representative role, other departments, notifications when a section is confirmed, and automatic approval without an ID card.

## Limitations to state in the report

- The section is as correct as the directory and the admin's check of the card.
- Until the real directory is loaded, section groups can be shown only with made-up data.
- Being in a section's group tells its members each other's gender; that follows from how IIUC names sections.

## Revised build order

Replaces the order in `2026-12-03-expansion-roadmap-design.md` from its piece 2 on. Times are rough.

| # | Piece | Time |
|---|---|---|
| 1 | Verified groups (this document) | 2 to 3 days |
| 2 | Events and workshops, with an audience. Workshops become the main form of mentoring; one-to-one booking stays for special cases | 2 to 3 days |
| | Stop for user testing | |
| 3 | Safety: report, block, admin removal, conduct rules | 2 days |
| 4 | Feed, with a Questions part where the asker marks the best answer | 4 days |
| 5 | Messages: one-to-one after the other person accepts, then section and batch chats | 7 to 8 days |
| Later | Profile photos, extra job fields | 2 to 2.5 days |

If time runs out, section and batch chats are cut first. Messages are protected by row security, not end-to-end encryption, so that reported messages can be reviewed.
