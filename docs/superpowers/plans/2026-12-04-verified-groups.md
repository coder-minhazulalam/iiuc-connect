# Verified Groups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Place every verified CSE member in the right batch and single-gender section, so later features can be limited to them.

**Architecture:** Groups are worked out from approved details, not stored. A section is written only by one database function that copies it from the official directory. The app adds a section to the claim form, a directory check to the admin queue, an admin page that loads the directory, and "Your groups" on the profile.

**Tech Stack:** Next.js 16 (Cache Components), React 19, Supabase Postgres with row security, Zod 4, Vitest, pgTAP, Playwright (Python). No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-04-verified-groups-design.md`

**Not yet run:** the code below was written against the repository as it stood on 4 December. Only the Task 1 helpers and their 39 tests have been run (in a temporary folder, all pass); the SQL, pages and browser script have not. Where a step fails, fix the code, not the assertion, and note it in the Dev Journal.

## Global Constraints

- CSE only. The stored value is exactly `CSE`.
- A batch is text matching `^[1-9][0-9]{0,2}$`. A section is one letter A to Z plus `M` or `F`; a leading semester number is accepted when typed and thrown away.
- A section is only ever set from a `student_directory` row. No function, screen or admin action may set one any other way.
- A section never appears on `profiles`, in Network search or on another member's page.
- Members never see "dev" words: write "directory", "section", "waiting for confirmation".
- The real directory never enters the repository, tests, screenshots or evidence. Made-up IDs start with `DEMO-`.
- No assertion in an existing test is weakened. No test account is created; reuse `tmp-forms-1` to `3` (D-059).
- Work on branch `sprint-groups` (CI runs on `sprint-*`). Merge with a merge commit. Never force-push.
- Read `node_modules/next/dist/docs/` before using a Next.js API not already used in the repository.
- Supabase project: `zhogqnudiosaqihzvkiq`. It is behind the live site.

## Why there are two migrations

The new claim rules refuse claims without a section, and the live form has no section box until the release. So the additive part goes to the hosted database first, where the old form keeps working, and the rules go in at the release (Task 9). This shortens the gap the spec accepted to about the length of one deployment.

## Two departures from the spec

1. The 64 members in `demo_data_more.sql` are the labelled set for `scripts/semantic-eval.mjs` (D-045, D-047). Their department becomes CSE but their text stays, or the evidence could not be reproduced. The three non-CSE members in `demo_data.sql` are rewritten as planned.
2. An import never confirms the section of the admin who runs it, and the list of differences also shows members the directory holds but who are still waiting. Otherwise an admin with no recorded section could write a directory row for themselves. Another admin must confirm them.

## File Structure

| File | Responsibility |
|---|---|
| `lib/groups/section.ts` | Batch and section format: parse and label |
| `lib/groups/directory-csv.ts` | CSV text to directory rows, or a list of faults |
| `lib/groups/match.ts` | Compare a claim with a directory row |
| `lib/groups/form-state.ts` | Form state types for the admin directory page |
| `supabase/migrations/20261204100000_verified_groups.sql` | Tables, row security, functions, audience rule |
| `supabase/migrations/20261204110000_claim_rules.sql` | Rules for new claims |
| `supabase/tests/014_verified_groups.test.sql` | Groups, placement, import, denial |
| `supabase/tests/015_claim_rules.test.sql` | Rules for new claims |
| `app/(app)/admin/directory/` | `page.tsx`, `actions.ts`, `forms.tsx` |
| `supabase/demo/demo_directory.sql` | Made-up IDs and directory rows |
| `e2e/groups.py` | Browser check |

Changed: `lib/verification/claim.ts`, `lib/verification/claim.test.ts`, `lib/verification/form-state.ts`, `app/(app)/verify/*`, `app/(app)/admin/verifications/page.tsx`, `app/(app)/profile/page.tsx`, `app/(app)/dashboard/page.tsx`, `app/privacy/page.tsx`, `app/about/page.tsx`, `app/(auth)/sign-up/page.tsx`, `components/content/faq-data.tsx`, `supabase/tests/002*`, `supabase/tests/012*`, `supabase/demo/*`, `e2e/verify.py`, `e2e/forms.py`, `e2e/test_accounts.sql`, `types/database.types.ts`, `.gitignore`.

---

### Task 1: Section, CSV and match helpers

**Files:**
- Create: `lib/groups/section.ts`, `lib/groups/directory-csv.ts`, `lib/groups/match.ts`
- Test: `lib/groups/section.test.ts`, `lib/groups/directory-csv.test.ts`, `lib/groups/match.test.ts`

**Interfaces:**
- Produces: `type Section = { letter: string; gender: "M" | "F" }`; `BATCH: RegExp`; `STUDENT_ID: RegExp`; `parseSection(input: string): Section | null`; `sectionCode(letter, gender): string`; `sectionLabel(letter: string, gender: string): string`; `type DirectoryRow = { student_id; full_name; batch; section_letter; section_gender }` (all strings); `parseDirectoryCsv(text: string): { ok: true; rows: DirectoryRow[] } | { ok: false; errors: string[] }`; `compareWithDirectory(claim, row): DirectoryMatch`

- [ ] **Step 1: Create the branch**

```powershell
git checkout -b sprint-groups
```

- [ ] **Step 2: Write the failing tests**

`lib/groups/section.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { BATCH, parseSection, sectionCode, sectionLabel } from "@/lib/groups/section";

describe("parseSection", () => {
  it.each([
    ["4DM", "D", "M"],
    ["1EF", "E", "F"],
    ["10EF", "E", "F"],
    ["dm", "D", "M"],
    [" 4dm ", "D", "M"],
  ])("reads %j and drops the semester", (input, letter, gender) => {
    expect(parseSection(input)).toEqual({ letter, gender });
  });

  it.each(["", "D", "4D", "4DX", "DDM", "100DM", "4 DM", "M4D", "4DMF"])("refuses %j", (input) => {
    expect(parseSection(input)).toBeNull();
  });
});

describe("batch", () => {
  it.each(["45", "55", "1", "999"])("accepts %s", (b) => expect(BATCH.test(b)).toBe(true));
  it.each(["", "0", "055", "2022", "55th", "5 5"])("refuses %j", (b) => expect(BATCH.test(b)).toBe(false));
});

it("labels a section", () => {
  expect(sectionCode("E", "M")).toBe("EM");
  expect(sectionLabel("E", "M")).toBe("Section E (male)");
  expect(sectionLabel("D", "F")).toBe("Section D (female)");
});
```

`lib/groups/directory-csv.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { MAX_DIRECTORY_ROWS, parseDirectoryCsv } from "@/lib/groups/directory-csv";

const HEAD = "student_id,full_name,batch,section";
const errors = (text: string) => {
  const result = parseDirectoryCsv(text);
  return result.ok ? [] : result.errors;
};

describe("parseDirectoryCsv", () => {
  it("reads rows, quoted names, a byte order mark, Windows line ends and blank lines", () => {
    const result = parseDirectoryCsv(
      `﻿${HEAD}\r\n demo-1 ,"Uddin, Rahim",55,4DM\r\n\r\nDEMO-2,"Ayesha ""Asha"" Noor",55,ef\r\n`,
    );
    expect(result).toEqual({
      ok: true,
      rows: [
        { student_id: "DEMO-1", full_name: "Uddin, Rahim", batch: "55", section_letter: "D", section_gender: "M" },
        { student_id: "DEMO-2", full_name: 'Ayesha "Asha" Noor', batch: "55", section_letter: "E", section_gender: "F" },
      ],
    });
  });

  it("takes columns in any order and ignores extra ones", () => {
    const result = parseDirectoryCsv("Phone,Section,Batch,Full_Name,Student_ID\n017,4DM,55,Rahim Uddin,DEMO-1");
    expect(result.ok && result.rows[0]).toEqual({
      student_id: "DEMO-1", full_name: "Rahim Uddin", batch: "55", section_letter: "D", section_gender: "M",
    });
    expect(JSON.stringify(result)).not.toContain("017");
  });

  it("names the missing columns", () => {
    expect(errors("student_id,full_name\nDEMO-1,Rahim")).toEqual(["Missing columns: batch, section."]);
  });

  it("refuses an empty file and one with only a header", () => {
    expect(errors("")).toEqual(["The file is empty."]);
    expect(errors(HEAD)).toEqual(["The file has no students in it."]);
  });

  it("gives the line of every fault, also after a name that spans two lines", () => {
    expect(errors(`${HEAD}\nDEMO-1,"Rahim\nUddin",55,4DM\nDEMO-2,Karim,2022,4DM\nDEMO-3,Salma,55,4D\n,Nila,55,4DF`)).toEqual([
      "Line 4: batch must be a number such as 55.",
      "Line 5: section must look like 4DM or DM.",
      "Line 6: student ID is missing or not valid.",
    ]);
  });

  it("refuses the same ID twice, whatever its case", () => {
    expect(errors(`${HEAD}\nDEMO-1,Rahim,55,4DM\ndemo-1,Karim,55,4DM`)).toEqual([
      "Line 3: student ID DEMO-1 is already on line 2.",
    ]);
  });

  it("refuses an unclosed quote and too many rows", () => {
    expect(errors(`${HEAD}\nDEMO-1,"Rahim,55,4DM`)).toEqual(["A quoted value is never closed."]);
    const many = Array.from({ length: MAX_DIRECTORY_ROWS + 1 }, (_, i) => `DEMO-${i},Rahim,55,4DM`).join("\n");
    expect(errors(`${HEAD}\n${many}`)).toEqual(["The file has more than 5000 students. Split it."]);
  });
});
```

`lib/groups/match.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { compareWithDirectory } from "@/lib/groups/match";

const row = { full_name: "Rahim Uddin", batch: "55", section_letter: "D", section_gender: "M" };

describe("compareWithDirectory", () => {
  it("says when the ID is not there", () => {
    expect(compareWithDirectory({ batch: "55", section: "DM" }, undefined)).toEqual({ kind: "missing" });
  });
  it("matches on batch and section", () => {
    expect(compareWithDirectory({ batch: "55", section: "DM" }, row).kind).toBe("match");
  });
  it("matches a graduate who gave no section on batch alone", () => {
    expect(compareWithDirectory({ batch: "55", section: null }, row).kind).toBe("match");
  });
  it.each([
    { batch: "54", section: "DM" },
    { batch: "55", section: "DF" },
    { batch: "55", section: "EM" },
    { batch: null, section: null },
  ])("differs for %j", (claim) => {
    expect(compareWithDirectory(claim, row)).toEqual({
      kind: "differs", name: "Rahim Uddin", batch: "55", section: "DM",
    });
  });
});
```

- [ ] **Step 3: Run them and see them fail**

Run: `npx vitest run lib/groups`
Expected: FAIL, the three modules cannot be found.

- [ ] **Step 4: Write the helpers**

`lib/groups/section.ts`:

```ts
/** A CSE section: one letter, and M or F because sections are single-gender. */
export type Section = { letter: string; gender: "M" | "F" };

/** A batch is a plain number: 45, 55. Same rule as the database. */
export const BATCH = /^[1-9][0-9]{0,2}$/;

/** Same rule as the database, after trimming and capitals. */
export const STUDENT_ID = /^[A-Z0-9][A-Z0-9/-]{1,18}[A-Z0-9]$/;

/**
 * Reads "4DM" or "DM". The number is the current semester, which changes every
 * term, so it is dropped: batch 55 1EM and 2EM are the same section.
 */
export function parseSection(input: string): Section | null {
  const match = /^(?:[0-9]{1,2})?([A-Z])([MF])$/.exec(input.trim().toUpperCase());
  return match ? { letter: match[1], gender: match[2] as Section["gender"] } : null;
}

export const sectionCode = (letter: string, gender: string) => `${letter}${gender}`;

export const sectionLabel = (letter: string, gender: string) =>
  `Section ${letter} (${gender === "F" ? "female" : "male"})`;
```

`lib/groups/directory-csv.ts`:

```ts
import { BATCH, STUDENT_ID, parseSection } from "@/lib/groups/section";

export const MAX_DIRECTORY_ROWS = 5000;
export const DIRECTORY_MAX_BYTES = 1024 * 1024;

const COLUMNS = ["student_id", "full_name", "batch", "section"] as const;
const SHOWN_ERRORS = 20;

/** The shape import_student_directory() takes. */
export type DirectoryRow = {
  student_id: string;
  full_name: string;
  batch: string;
  section_letter: string;
  section_gender: string;
};

type Line = { line: number; cells: string[] };

/** Splits CSV text, honouring quotes. Null when a quote is never closed. */
function split(text: string): Line[] | null {
  const lines: Line[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let start = 1;

  const endLine = () => {
    cells.push(cell);
    if (cells.some((c) => c.trim() !== "")) lines.push({ line: start, cells });
    cells = [];
    cell = "";
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n") line++;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      cells.push(cell);
      cell = "";
    } else if (c === "\n") {
      endLine();
      start = line;
    } else if (c !== "\r") cell += c;
  }
  if (quoted) return null;
  endLine();
  return lines;
}

/** Reads the directory file. Either every row is good, or nothing is returned but the faults. */
export function parseDirectoryCsv(
  text: string,
): { ok: true; rows: DirectoryRow[] } | { ok: false; errors: string[] } {
  const lines = split(text.replace(/^﻿/, ""));
  if (!lines) return { ok: false, errors: ["A quoted value is never closed."] };
  const [header, ...body] = lines;
  if (!header) return { ok: false, errors: ["The file is empty."] };

  const names = header.cells.map((c) => c.trim().toLowerCase());
  const missing = COLUMNS.filter((c) => !names.includes(c));
  if (missing.length > 0) return { ok: false, errors: [`Missing columns: ${missing.join(", ")}.`] };
  if (body.length === 0) return { ok: false, errors: ["The file has no students in it."] };
  if (body.length > MAX_DIRECTORY_ROWS) {
    return { ok: false, errors: [`The file has more than ${MAX_DIRECTORY_ROWS} students. Split it.`] };
  }

  const at = Object.fromEntries(COLUMNS.map((c) => [c, names.indexOf(c)])) as Record<(typeof COLUMNS)[number], number>;
  const seen = new Map<string, number>();
  const errors: string[] = [];
  const rows: DirectoryRow[] = [];

  for (const { line, cells } of body) {
    const get = (c: (typeof COLUMNS)[number]) => (cells[at[c]] ?? "").replace(/\s+/g, " ").trim();
    const studentId = get("student_id").toUpperCase();
    const fullName = get("full_name");
    const batch = get("batch");
    const section = parseSection(get("section"));
    const before = seen.get(studentId);

    if (!STUDENT_ID.test(studentId)) errors.push(`Line ${line}: student ID is missing or not valid.`);
    else if (before) errors.push(`Line ${line}: student ID ${studentId} is already on line ${before}.`);
    else seen.set(studentId, line);
    if (fullName.length < 2 || fullName.length > 120) errors.push(`Line ${line}: name is missing or too long.`);
    if (!BATCH.test(batch)) errors.push(`Line ${line}: batch must be a number such as 55.`);
    if (!section) errors.push(`Line ${line}: section must look like 4DM or DM.`);
    else {
      rows.push({
        student_id: studentId,
        full_name: fullName,
        batch,
        section_letter: section.letter,
        section_gender: section.gender,
      });
    }
  }

  if (errors.length === 0) return { ok: true, rows };
  const more = errors.length - SHOWN_ERRORS;
  return {
    ok: false,
    errors: more > 0 ? [...errors.slice(0, SHOWN_ERRORS), `And ${more} more.`] : errors,
  };
}
```

`lib/groups/match.ts`:

```ts
import { sectionCode } from "@/lib/groups/section";

export type DirectoryMatch =
  | { kind: "missing" }
  | { kind: "match" | "differs"; name: string; batch: string; section: string };

/** How a claim compares with the directory. Names are shown, not compared: spellings vary. */
export function compareWithDirectory(
  claim: { batch: string | null; section: string | null },
  row: { full_name: string; batch: string; section_letter: string; section_gender: string } | undefined,
): DirectoryMatch {
  if (!row) return { kind: "missing" };
  const section = sectionCode(row.section_letter, row.section_gender);
  const same = claim.batch === row.batch && (claim.section === null || claim.section === section);
  return { kind: same ? "match" : "differs", name: row.full_name, batch: row.batch, section };
}
```

- [ ] **Step 5: Run the tests, lint and commit**

Run: `npx vitest run lib/groups; npm run lint`
Expected: PASS, no lint errors.

```powershell
git add lib/groups
git commit -m "Read sections, batches and the directory file (D-060)"
```

---

### Task 2: Tables, placement and the audience rule

**Files:**
- Create: `supabase/migrations/20261204100000_verified_groups.sql`
- Test: `supabase/tests/014_verified_groups.test.sql`

**Interfaces:**
- Consumes: `private.is_admin()`, `private.transition_verification(...)`.
- Produces:
  - `public.student_directory`, `public.member_sections`, `public.placement_events`
  - `verification_requests.claimed_section_letter`, `.claimed_section_gender`
  - enum `public.audience_kind` (`community`, `batch`, `section`)
  - `private.in_audience(p_kind, p_department, p_batch, p_section_letter, p_section_gender) returns boolean`
  - `public.import_student_directory(p_rows jsonb) returns jsonb` with keys `added, changed, unchanged, confirmed, attention`
  - `public.directory_differences()` returning `user_id, student_id, member_name, directory_name, member_batch, directory_batch, member_section, directory_section, confirmed`
  - `public.apply_directory_placement(p_user_id uuid)`, `public.correct_batch(p_user_id uuid, p_batch text, p_reason text)`
  - `public.my_groups()` returning one row: `department, batch, section_letter, section_gender, section_waiting`

- [ ] **Step 1: Write the failing test**

`supabase/tests/014_verified_groups.test.sql`:

```sql
-- =============================================================================
-- IIUC Connect — pgTAP tests: verified groups (D-060)
--
-- What this proves:
--   * A section is set only from the directory, after an admin approved the claim.
--   * Nobody outside a section, batch or the verified community passes the shared
--     audience rule, and never someone of the other gender's section.
--   * Members cannot write placements or read the directory or another's section.
--   * Imports are all or nothing, repeatable, and never move a placed member.
--
-- Runs inside one transaction that is rolled back.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(57);

-- Fixtures (fictional people)
--  1 admin, 2 second admin, 3 Esha 55 EF, 4 Emon 55 EM, 5 Dina 55 DF, 6 Older 45 EF,
--  7 Wait 55 (not in the directory), 8 newcomer, 9 Mixed (claims DM, directory says EM), 10 graduate
create function pg_temp.uid(n int) returns uuid language sql immutable as
  $$ select ('d1400000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.act(n int) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.claim(n int, p_batch text, p_letter text, p_gender text, p_kind public.affiliation default 'student')
returns void language plpgsql as $$
begin
  perform pg_temp.act(n);
  insert into public.verification_requests
    (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch,
     claimed_graduation_year, claimed_section_letter, claimed_section_gender)
  values ('document', p_kind, 'T14-' || lpad(n::text, 3, '0'), 'CSE', p_batch,
          case when p_kind = 'alumni' then 2019 end, p_letter, p_gender);
end $$;
create function pg_temp.approve(n int) returns void language plpgsql as $$
begin
  perform pg_temp.act(1);
  update public.verification_requests set status = 'approved' where user_id = pg_temp.uid(n) and status = 'pending';
end $$;
create function pg_temp.row14(n int, p_batch text, p_letter text, p_gender text) returns jsonb language sql as
  $$ select jsonb_build_object('student_id', 'T14-' || lpad(n::text, 3, '0'), 'full_name', 'Person ' || n,
                               'batch', p_batch, 'section_letter', p_letter, 'section_gender', p_gender) $$;
create function pg_temp.placed(n int) returns text language sql as
  $$ select concat_ws('/', p.batch, coalesce(ms.section_letter || ms.section_gender, 'waiting'))
       from public.profiles p left join public.member_sections ms on ms.user_id = p.id where p.id = pg_temp.uid(n) $$;
-- may person n see something for batch b, section l g?
create function pg_temp.sees(n int, b text, l text, g text) returns boolean language plpgsql as $$
begin
  perform pg_temp.act(n);
  return private.in_audience('section', 'CSE', b, l, g);
end $$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select pg_temp.uid(n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'groups' || n || '@test.invalid', now()
  from generate_series(1, 10) n;
update public.profiles set role = 'admin' where id in (pg_temp.uid(1), pg_temp.uid(2));

-- -----------------------------------------------------------------------------
-- 1. Import, and who may run it
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act(8);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.import_student_directory(jsonb_build_array(pg_temp.row14(3, '55', 'E', 'F'))) $$,
  '42501', null, 'a member cannot import the directory');

select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(
  public.import_student_directory(jsonb_build_array(
    pg_temp.row14(3, '55', 'E', 'F'), pg_temp.row14(4, '55', 'E', 'M'), pg_temp.row14(5, '55', 'D', 'F'),
    pg_temp.row14(6, '45', 'E', 'F'), pg_temp.row14(9, '55', 'E', 'M'))),
  '{"added":5,"changed":0,"unchanged":0,"confirmed":0,"attention":0}'::jsonb,
  'an admin can import the directory');
insert into _tap_out (line) select extensions.is(
  public.import_student_directory(jsonb_build_array(pg_temp.row14(3, '55', 'E', 'F'))),
  '{"added":0,"changed":0,"unchanged":1,"confirmed":0,"attention":0}'::jsonb,
  'importing the same row again changes nothing');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.import_student_directory(jsonb_build_array(pg_temp.row14(20, '55', 'E', 'F'), pg_temp.row14(21, '2022', 'E', 'F'))) $$,
  '23514', null, 'a row with an odd batch is refused');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.student_directory where student_id = 'T14-020'), 0,
  'and the good row beside it was not saved');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.import_student_directory(jsonb_build_array(pg_temp.row14(20, '55', 'E', 'F'), pg_temp.row14(20, '55', 'D', 'F'))) $$,
  '22023', 'a student ID appears twice', 'the same ID twice is refused');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.import_student_directory('[]'::jsonb) $$, '22023', 'give 1 to 5000 rows', 'an empty import is refused');

-- -----------------------------------------------------------------------------
-- 2. Approval places a member
-- -----------------------------------------------------------------------------
select pg_temp.claim(3, '55', 'E', 'F'), pg_temp.claim(4, '55', 'E', 'M'), pg_temp.claim(5, '55', 'D', 'F'),
       pg_temp.claim(6, '45', 'E', 'F'), pg_temp.claim(7, '55', 'D', 'M'), pg_temp.claim(9, '55', 'D', 'M'),
       pg_temp.claim(10, '30', null, null, 'alumni');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.ok(
  not private.in_audience('section', 'CSE', '55', 'E', 'F') and not private.in_audience('community', 'CSE', null, null, null),
  'a claim alone opens nothing, even when the directory agrees');
select pg_temp.approve(n) from unnest(array[3, 4, 5, 6, 7, 9, 10]) n;
reset role;

insert into _tap_out (line) select extensions.is(pg_temp.placed(3), '55/EF', 'the directory agrees: confirmed at once');
insert into _tap_out (line) select extensions.is(pg_temp.placed(7), '55/waiting', 'not in the directory: batch as claimed, section waits');
insert into _tap_out (line) select extensions.is(pg_temp.placed(9), '55/EM', 'the directory differs: its section is used, not the claim');
insert into _tap_out (line) select extensions.is(pg_temp.placed(10), '30/waiting', 'a graduate without a section is approved');
insert into _tap_out (line) select extensions.is(
  (select concat_ws('/', cause::text, new_section, actor_id::text) from public.placement_events where user_id = pg_temp.uid(3)),
  'approval/EF/' || pg_temp.uid(1), 'the placement is logged with the admin');

-- -----------------------------------------------------------------------------
-- 3. The audience rule
-- -----------------------------------------------------------------------------
set local role authenticated;
insert into _tap_out (line) select extensions.ok(pg_temp.sees(3, '55', 'E', 'F'), 'a member passes for their own section');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(4, '55', 'E', 'F'), 'the male section is refused the matching female one');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(3, '55', 'E', 'M'), 'the female section is refused the matching male one');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(5, '55', 'E', 'F'), 'another letter is refused');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(6, '55', 'E', 'F'), 'another batch is refused');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(7, '55', 'D', 'M'), 'a waiting member is refused the section they claimed');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(9, '55', 'D', 'M'), 'a wrong claim gives nothing');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(1, '55', 'E', 'F'), 'an admin outside the section is refused');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(3, '55', null, null), 'a section audience without a section matches nobody');

select pg_temp.act(7);
insert into _tap_out (line) select extensions.ok(private.in_audience('batch', 'CSE', '55', null, null), 'a waiting member has the batch');
insert into _tap_out (line) select extensions.ok(private.in_audience('community', 'CSE', null, null, null), 'and the community');
insert into _tap_out (line) select extensions.ok(not private.in_audience('batch', 'CSE', '45', null, null), 'but not another batch');
insert into _tap_out (line) select extensions.ok(not private.in_audience('batch', 'EEE', '55', null, null), 'nor the same number in another department');
insert into _tap_out (line) select extensions.ok(not private.in_audience('batch', 'CSE', null, null, null), 'a batch audience without a batch matches nobody');
select pg_temp.act(8);
insert into _tap_out (line) select extensions.ok(not private.in_audience('community', 'CSE', null, null, null), 'an unverified member is refused the community');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select private.in_audience('community', 'CSE', null, null, null) $$, '42501', null, 'a signed-out visitor cannot ask');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select count(*) from public.student_directory $$, '42501', null, 'nor read the directory');

-- -----------------------------------------------------------------------------
-- 4. What a member can read and write
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.student_directory), 0, 'a member sees no directory row');
insert into _tap_out (line) select extensions.is(
  (select array_agg(user_id) from public.member_sections), array[pg_temp.uid(3)], 'a member sees only their own section');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.placement_events where user_id <> pg_temp.uid(3)), 0, 'and only their own placement history');
insert into _tap_out (line) select extensions.is(
  (select concat_ws('/', department, batch, section_letter || section_gender, section_waiting::text) from public.my_groups()),
  'CSE/55/EF/false', 'my_groups gives their groups');
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.member_sections set section_gender = 'M' $$, '42501', null, 'a member cannot change their section');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.member_sections (user_id, section_letter, section_gender) values (pg_temp.uid(3), 'E', 'M') $$,
  '42501', null, 'nor add one');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.student_directory (student_id, full_name, batch, section_letter, section_gender) values ('T14-030', 'X Y', '55', 'E', 'M') $$,
  '42501', null, 'nor write to the directory');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.apply_directory_placement(pg_temp.uid(9)) $$, '42501', null, 'nor apply a placement');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.correct_batch(pg_temp.uid(7), '54', 'because') $$, '42501', null, 'nor correct a batch');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.directory_differences() $$, '42501', null, 'nor list the differences');
select pg_temp.act(7);
insert into _tap_out (line) select extensions.ok((select section_waiting from public.my_groups()), 'a waiting student is told so');
select pg_temp.act(10);
insert into _tap_out (line) select extensions.ok(
  (select not section_waiting from public.my_groups()), 'a graduate who gave no section is not');
select pg_temp.act(8);
insert into _tap_out (line) select extensions.is((select count(*)::int from public.my_groups()), 0, 'an unverified member has no groups');

-- -----------------------------------------------------------------------------
-- 5. A later import
-- -----------------------------------------------------------------------------
select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(
  public.import_student_directory(jsonb_build_array(pg_temp.row14(7, '55', 'D', 'M'), pg_temp.row14(3, '55', 'D', 'F'))),
  '{"added":1,"changed":1,"unchanged":0,"confirmed":1,"attention":1}'::jsonb,
  'an import confirms who agrees and counts who differs');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.placed(7), '55/DM', 'the waiting member is confirmed');
insert into _tap_out (line) select extensions.is(pg_temp.placed(3), '55/EF', 'a placed member is not moved by an import');
set local role authenticated;
select pg_temp.act(1);
insert into _tap_out (line) select extensions.is(
  (select concat_ws('/', member_section, directory_section) from public.directory_differences() where user_id = pg_temp.uid(3)),
  'EF/DF', 'the difference is listed for an admin');
select public.apply_directory_placement(pg_temp.uid(3));
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.placed(3), '55/DF', 'an admin can use the directory''s details');

-- An admin who is a student: the import they run must not confirm them.
update public.profiles set department = 'CSE', batch = '55' where id = pg_temp.uid(1);
select private.transition_verification(pg_temp.uid(1), 'verified_student', null, 'test', null);
update public.profile_private set student_id = 'T14-001' where user_id = pg_temp.uid(1);
set local role authenticated;
select pg_temp.act(1);
select public.import_student_directory(jsonb_build_array(pg_temp.row14(1, '55', 'E', 'F')));
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.apply_directory_placement(pg_temp.uid(1)) $$, '42501', 'another admin must do this', 'an admin cannot place themselves');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.placed(1), '55/waiting', 'nor by importing a row for themselves');

-- -----------------------------------------------------------------------------
-- 6. Correcting a batch
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act(1);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.correct_batch(pg_temp.uid(4), '54', 'Typed wrongly') $$, '22023', 'the directory holds this student',
  'a batch the directory gives cannot be typed over');
select public.correct_batch(pg_temp.uid(10), '31', 'Typed wrongly');
reset role;
insert into _tap_out (line) select extensions.is(
  (select concat_ws('/', old_batch, new_batch, reason) from public.placement_events
    where user_id = pg_temp.uid(10) and cause = 'batch_corrected'),
  '30/31/Typed wrongly', 'a correction is logged with its reason');

-- -----------------------------------------------------------------------------
-- 7. Withdrawn verification, the log, and deleted accounts
-- -----------------------------------------------------------------------------
select private.transition_verification(pg_temp.uid(4), 'email_verified', null, 'test', null);
set local role authenticated;
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(4, '55', 'E', 'M'), 'a withdrawn member loses their section');
reset role;
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.placement_events set new_section = 'EM' where user_id = pg_temp.uid(3) $$, '42501', null, 'the log cannot be edited');
insert into _tap_out (line) select extensions.throws_ok(
  $$ delete from public.placement_events where user_id = pg_temp.uid(3) $$, '42501', null, 'nor deleted from');
insert into _tap_out (line) select extensions.lives_ok(
  $$ delete from auth.users where id in (pg_temp.uid(1), pg_temp.uid(5)) $$, 'the admin and a placed member can be deleted');
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.placement_events where new_section = 'DF' and user_id is null), 1,
  'and the deleted member''s log entry stays without the name');

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
```

Count the assertions (`(Select-String -Path supabase/tests/014_verified_groups.test.sql -Pattern "insert into _tap_out \(line\) select extensions\.(?!plan|finish)").Count`) and set `plan(...)` to that number.

- [ ] **Step 2: Run it and see it fail**

Run the file's content through the Supabase `execute_sql` tool on `zhogqnudiosaqihzvkiq`.
Expected: an error that `claimed_section_letter`, `import_student_directory` or `member_sections` does not exist.

- [ ] **Step 3: Write the migration**

`supabase/migrations/20261204100000_verified_groups.sql`:

```sql
-- =============================================================================
-- IIUC Connect — verified groups (D-060)
--
-- Puts verified CSE members in their batch and single-gender section.
--   * student_directory  the official list, loaded by an admin
--   * member_sections    a member's confirmed section
--   * placement_events   append-only log of every placement
-- A section is written by one function, private.place_from_directory, which
-- copies it from a directory row. Nothing else can set one, not even an admin.
-- Groups are not stored: private.in_audience works them out, and events, the
-- feed and chats will use it in their policies.
-- The rules for new claims come in the next migration, with the new form.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Make existing data fit
-- -----------------------------------------------------------------------------
update public.profiles set department = 'CSE'
 where lower(btrim(department)) = 'cse' and department <> 'CSE';
-- Not a batch number (one test member typed a year). An admin sets it again.
update public.profiles set batch = null where batch !~ '^[1-9][0-9]{0,2}$';
update public.profile_private set student_id = upper(btrim(student_id))
 where student_id <> upper(btrim(student_id));

alter table public.profiles
  add constraint profiles_batch_number check (batch is null or batch ~ '^[1-9][0-9]{0,2}$');
-- One spelling per ID, so the unique index really means one member per ID.
alter table public.profile_private
  add constraint profile_private_student_id_capitals
    check (student_id is null or student_id = upper(btrim(student_id)));

-- -----------------------------------------------------------------------------
-- 2. Tables
-- -----------------------------------------------------------------------------
create type public.audience_kind as enum ('community', 'batch', 'section');
create type public.placement_cause as enum ('approval', 'directory_import', 'admin_applied', 'batch_corrected');

create table public.student_directory (
  student_id     text primary key,
  full_name      text not null,
  department     text not null default 'CSE',
  batch          text not null,
  section_letter text not null,
  section_gender text not null,
  updated_at     timestamptz not null default now(),

  constraint student_directory_id_format check (student_id ~ '^[A-Z0-9][A-Z0-9/-]{1,18}[A-Z0-9]$'),
  constraint student_directory_name_len check (char_length(btrim(full_name)) between 2 and 120),
  constraint student_directory_department check (department = 'CSE'),
  constraint student_directory_batch check (batch ~ '^[1-9][0-9]{0,2}$'),
  constraint student_directory_letter check (section_letter ~ '^[A-Z]$'),
  constraint student_directory_gender check (section_gender in ('M', 'F'))
);
comment on table public.student_directory is
  'The official CSE student list. Personal data of people who may not have joined: admins only.';

-- Apart from profiles because a section reveals gender and row security cannot hide one column.
create table public.member_sections (
  user_id        uuid primary key references public.profiles (id) on delete cascade,
  section_letter text not null,
  section_gender text not null,
  confirmed_at   timestamptz not null default now(),

  constraint member_sections_letter check (section_letter ~ '^[A-Z]$'),
  constraint member_sections_gender check (section_gender in ('M', 'F'))
);
comment on table public.member_sections is
  'Sections confirmed by the directory. Written only by private.place_from_directory and approval.';

create table public.placement_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete set null,
  actor_id    uuid references public.profiles (id) on delete set null,
  cause       public.placement_cause not null,
  old_batch   text,
  new_batch   text,
  old_section text,
  new_section text,
  reason      text,
  created_at  timestamptz not null default now(),

  constraint placement_events_reason_len check (reason is null or char_length(reason) <= 500)
);
create index placement_events_user_idx on public.placement_events (user_id, created_at desc);
create index placement_events_actor_idx on public.placement_events (actor_id);

alter table public.verification_requests
  add column claimed_section_letter text,
  add column claimed_section_gender text,
  add constraint verification_requests_section_format
    check ((claimed_section_letter is null and claimed_section_gender is null)
           or (claimed_section_letter is not null and claimed_section_gender is not null
               and claimed_section_letter ~ '^[A-Z]$' and claimed_section_gender in ('M', 'F')));

-- -----------------------------------------------------------------------------
-- 3. The log is append-only, like verification_events
-- -----------------------------------------------------------------------------
create function private.placement_events_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- The only permitted UPDATE is a foreign key clearing a deleted account.
  if tg_op = 'UPDATE'
     and to_jsonb(new) - 'user_id' - 'actor_id' = to_jsonb(old) - 'user_id' - 'actor_id'
     and (new.user_id is null or new.user_id = old.user_id)
     and (new.actor_id is null or new.actor_id = old.actor_id)
  then
    return new;
  end if;
  raise exception 'placement_events is append-only' using errcode = '42501';
end;
$$;

create trigger placement_events_no_update_delete
  before update or delete on public.placement_events
  for each row execute function private.placement_events_guard();
create trigger placement_events_no_truncate
  before truncate on public.placement_events
  for each statement execute function private.placement_events_guard();

-- -----------------------------------------------------------------------------
-- 4. Placement
-- -----------------------------------------------------------------------------
-- Copies a member's batch and section from the directory. False when their ID
-- is not in it. The only code that gives anyone a section.
create function private.place_from_directory(p_user_id uuid, p_actor_id uuid, p_cause public.placement_cause)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.student_directory%rowtype;
  v_old_batch text;
  v_old_section text;
begin
  select p.batch into v_old_batch from public.profiles p where p.id = p_user_id for update;
  select ms.section_letter || ms.section_gender into v_old_section
    from public.member_sections ms where ms.user_id = p_user_id;

  select d.* into v_row
    from public.student_directory d
    join public.profile_private pp on pp.student_id = d.student_id
   where pp.user_id = p_user_id;
  if not found then
    return false;
  end if;

  update public.profiles set batch = v_row.batch, department = v_row.department
   where id = p_user_id
     and (batch is distinct from v_row.batch or department is distinct from v_row.department);

  insert into public.member_sections (user_id, section_letter, section_gender)
  values (p_user_id, v_row.section_letter, v_row.section_gender)
  on conflict (user_id) do update
     set section_letter = excluded.section_letter,
         section_gender = excluded.section_gender,
         confirmed_at   = now();

  if v_old_batch is distinct from v_row.batch
     or v_old_section is distinct from v_row.section_letter || v_row.section_gender
  then
    insert into public.placement_events (user_id, actor_id, cause, old_batch, new_batch, old_section, new_section)
    values (p_user_id, p_actor_id, p_cause, v_old_batch, v_row.batch,
            v_old_section, v_row.section_letter || v_row.section_gender);
  end if;
  return true;
end;
$$;

-- Verified members whose ID is in the directory, beside what it says. What the
-- member has is their confirmed section, or else the one they last claimed.
create function private.directory_matches()
returns table (
  user_id uuid, student_id text, member_name text, directory_name text,
  member_batch text, directory_batch text, member_section text, directory_section text,
  confirmed boolean, differs boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, d.student_id, p.full_name, d.full_name, p.batch, d.batch, m.section, x.section,
         ms.user_id is not null,
         p.batch is distinct from d.batch or coalesce(m.section, x.section) <> x.section
    from public.profiles p
    join public.profile_private pp on pp.user_id = p.id
    join public.student_directory d on d.student_id = pp.student_id
    left join public.member_sections ms on ms.user_id = p.id
    left join lateral (
      select r.claimed_section_letter || r.claimed_section_gender as section
        from public.verification_requests r
       where r.user_id = p.id and r.status = 'approved'
       order by r.decided_at desc
       limit 1
    ) c on true
    cross join lateral (select coalesce(ms.section_letter || ms.section_gender, c.section) as section) m
    cross join lateral (select d.section_letter || d.section_gender as section) x
   where p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
$$;

-- Approval: as before, then the directory's batch and section where it has them.
create or replace function private.verification_requests_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_section text;
begin
  if old.status <> 'pending' or new.status = 'pending' then
    return new;
  end if;

  if new.status = 'approved' then
    perform private.transition_verification(
      new.user_id,
      case new.claimed_affiliation
        when 'student' then 'verified_student'::public.verification_status
        else 'verified_alumni'::public.verification_status
      end,
      new.reviewer_id, 'request:' || new.id::text, new.review_notes
    );

    update public.profiles
       set affiliation     = new.claimed_affiliation,
           department      = new.claimed_department,
           batch           = new.claimed_batch,
           graduation_year = coalesce(new.claimed_graduation_year, graduation_year)
     where id = new.user_id;

    -- Raises unique_violation when another member already holds this ID, which
    -- rolls the whole approval back and tells the admin why.
    update public.profile_private
       set student_id = new.claimed_student_id
     where user_id = new.user_id;

    if not private.place_from_directory(new.user_id, new.reviewer_id, 'approval') then
      -- Approved again with an ID the directory lacks: an old section must not stay.
      delete from public.member_sections ms where ms.user_id = new.user_id
      returning ms.section_letter || ms.section_gender into v_old_section;
      if v_old_section is not null then
        insert into public.placement_events (user_id, actor_id, cause, old_batch, new_batch, old_section)
        values (new.user_id, new.reviewer_id, 'approval', new.claimed_batch, new.claimed_batch, v_old_section);
      end if;
    end if;
  else
    -- rejected or cancelled: back to a confirmed email, nothing else changes.
    perform private.transition_verification(
      new.user_id, 'email_verified',
      coalesce(new.reviewer_id, auth.uid()),
      'request:' || new.id::text,
      case when new.status = 'rejected' then new.review_notes end
    );
  end if;

  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. What admins can do
-- -----------------------------------------------------------------------------
create function public.import_student_directory(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total int;
  v_added int;
  v_changed int;
  v_confirmed int := 0;
  v_member uuid;
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 5000 then
    raise exception 'give 1 to 5000 rows' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_to_recordset(p_rows) as r(student_id text)
              group by r.student_id having count(*) > 1) then
    raise exception 'a student ID appears twice' using errcode = '22023';
  end if;

  v_total := jsonb_array_length(p_rows);
  select count(*) filter (where d.student_id is null),
         count(*) filter (where d.student_id is not null
                            and (d.full_name, d.batch, d.section_letter, d.section_gender)
                                is distinct from (r.full_name, r.batch, r.section_letter, r.section_gender))
    into v_added, v_changed
    from jsonb_to_recordset(p_rows) as r(student_id text, full_name text, batch text, section_letter text, section_gender text)
    left join public.student_directory d on d.student_id = r.student_id;

  -- Any faulty row breaks a constraint and undoes the whole import.
  insert into public.student_directory as d (student_id, full_name, batch, section_letter, section_gender)
  select r.student_id, r.full_name, r.batch, r.section_letter, r.section_gender
    from jsonb_to_recordset(p_rows) as r(student_id text, full_name text, batch text, section_letter text, section_gender text)
  on conflict (student_id) do update
     set full_name = excluded.full_name, batch = excluded.batch,
         section_letter = excluded.section_letter, section_gender = excluded.section_gender,
         updated_at = now();

  -- Confirm who agrees and is still waiting. Never the admin running the import:
  -- they could have written the row for themselves.
  for v_member in
    select m.user_id from private.directory_matches() m
     where not m.confirmed and not m.differs and m.user_id <> (select auth.uid())
  loop
    perform private.place_from_directory(v_member, (select auth.uid()), 'directory_import');
    v_confirmed := v_confirmed + 1;
  end loop;

  return jsonb_build_object(
    'added', v_added, 'changed', v_changed, 'unchanged', v_total - v_added - v_changed,
    'confirmed', v_confirmed,
    'attention', (select count(*) from private.directory_matches() m where m.differs or not m.confirmed));
end;
$$;

create function public.directory_differences()
returns table (
  user_id uuid, student_id text, member_name text, directory_name text,
  member_batch text, directory_batch text, member_section text, directory_section text,
  confirmed boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return query
    select m.user_id, m.student_id, m.member_name, m.directory_name, m.member_batch, m.directory_batch,
           m.member_section, m.directory_section, m.confirmed
      from private.directory_matches() m
     where m.differs or not m.confirmed
     order by m.member_name;
end;
$$;

create function public.apply_directory_placement(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'another admin must do this' using errcode = '42501';
  end if;
  if not exists (select 1 from private.directory_matches() m where m.user_id = p_user_id) then
    raise exception 'the directory does not hold this member' using errcode = '22023';
  end if;
  perform private.place_from_directory(p_user_id, (select auth.uid()), 'admin_applied');
end;
$$;

create function public.correct_batch(p_user_id uuid, p_batch text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
  v_section text;
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'another admin must do this' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 5 and 500 then
    raise exception 'give a reason' using errcode = '22023';
  end if;
  if p_batch is null then
    raise exception 'give a batch' using errcode = '22023';
  end if;
  if exists (select 1 from private.directory_matches() m where m.user_id = p_user_id) then
    raise exception 'the directory holds this student' using errcode = '22023';
  end if;

  select p.batch into v_old from public.profiles p
   where p.id = p_user_id
     and p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
     for update;
  if not found then
    raise exception 'not a verified member' using errcode = '22023';
  end if;
  if v_old is not distinct from p_batch then
    return;
  end if;

  select ms.section_letter || ms.section_gender into v_section
    from public.member_sections ms where ms.user_id = p_user_id;
  update public.profiles set batch = p_batch where id = p_user_id;
  insert into public.placement_events (user_id, actor_id, cause, old_batch, new_batch, old_section, new_section, reason)
  values (p_user_id, (select auth.uid()), 'batch_corrected', v_old, p_batch, v_section, v_section, btrim(p_reason));
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. What members can ask
-- -----------------------------------------------------------------------------
-- The caller's own groups, under their own row security. No row when not verified.
create function public.my_groups()
returns table (department text, batch text, section_letter text, section_gender text, section_waiting boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.department, p.batch, ms.section_letter, ms.section_gender,
         ms.user_id is null
         and (p.affiliation = 'student'
              or exists (select 1 from public.verification_requests r
                          where r.user_id = p.id and r.status = 'approved'
                            and r.claimed_section_letter is not null))
    from public.profiles p
    left join public.member_sections ms on ms.user_id = p.id
   where p.id = (select auth.uid())
     and p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
$$;

-- The one rule for "who is this for". Events, posts and chats store the five
-- values and call this in their policies. Admins get nothing extra from it.
create function private.in_audience(
  p_kind public.audience_kind, p_department text, p_batch text, p_section_letter text, p_section_gender text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.profiles p
     where p.id = (select auth.uid())
       and p.verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
       and case p_kind
             when 'community' then true
             when 'batch' then p.department = p_department and p.batch = p_batch
             when 'section' then p.department = p_department and p.batch = p_batch
               and exists (select 1 from public.member_sections ms
                            where ms.user_id = p.id
                              and ms.section_letter = p_section_letter
                              and ms.section_gender = p_section_gender)
             else false
           end
  );
$$;

-- -----------------------------------------------------------------------------
-- 7. Privileges and row security
-- -----------------------------------------------------------------------------
revoke all on public.student_directory, public.member_sections, public.placement_events from anon, authenticated;
grant select on public.student_directory, public.member_sections, public.placement_events to authenticated;
revoke update, delete, truncate on public.placement_events from service_role;
grant insert (claimed_section_letter, claimed_section_gender) on public.verification_requests to authenticated;

alter table public.student_directory enable row level security;
alter table public.member_sections   enable row level security;
alter table public.placement_events  enable row level security;

create policy student_directory_select_admin on public.student_directory for select to authenticated
  using ((select private.is_admin()));
create policy member_sections_select_own_or_admin on public.member_sections for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy placement_events_select_own_or_admin on public.placement_events for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

revoke all on function private.placement_events_guard() from public;
revoke all on function private.place_from_directory(uuid, uuid, public.placement_cause) from public;
revoke all on function private.directory_matches() from public;
revoke all on function private.in_audience(public.audience_kind, text, text, text, text) from public;
grant execute on function private.in_audience(public.audience_kind, text, text, text, text) to authenticated, service_role;

revoke all on function public.import_student_directory(jsonb) from public, anon;
revoke all on function public.directory_differences() from public, anon;
revoke all on function public.apply_directory_placement(uuid) from public, anon;
revoke all on function public.correct_batch(uuid, text, text) from public, anon;
revoke all on function public.my_groups() from public, anon;
grant execute on function public.import_student_directory(jsonb) to authenticated;
grant execute on function public.directory_differences() to authenticated;
grant execute on function public.apply_directory_placement(uuid) to authenticated;
grant execute on function public.correct_batch(uuid, text, text) to authenticated;
grant execute on function public.my_groups() to authenticated;
```

- [ ] **Step 4: Dry run on the hosted database**

CI's database is empty, so only this step shows whether the new constraints accept the real rows. Through `execute_sql`, run `begin;`, the migration, then the query below, then `rollback;`:

```sql
select (select count(*) from public.profiles where department = 'cse') as small_cse,
       (select count(*) from public.profiles where batch is null) as no_batch,
       (select count(*) from public.profile_private where student_id is not null) as with_id;
```

Expected: no error; `small_cse` 0; `with_id` 3 (the 4 December figure). A `23505` here means two accounts hold one ID in different case: stop and show the owner.

- [ ] **Step 5: Run the new test against the dry run**

Through `execute_sql`: the test file with the migration's text pasted straight after its first `begin;`.
Expected: every line starts with `ok`, none with `not ok`, and the count equals the plan. Nothing is kept, because the file ends in `rollback`.

- [ ] **Step 6: Apply the migration and check it**

Use `apply_migration` with the name `verified_groups`. Then `list_migrations`; if the recorded version differs from the file name, rename the file to match it, as earlier migrations did.
Run through `execute_sql`: all the pgTAP files, 001 to 014. Expected: no `not ok` line.
Run `get_advisors` (security). Expected: no new error. New warnings that signed-in users can run the security-definer functions in `public` are expected, because each checks `is_admin()` first; list them in the evidence file.

- [ ] **Step 7: Refresh meaning search**

Changing `cse` to `CSE` can mark profiles stale, and a stale profile is left out of meaning search until it is embedded again.

Run: `node scripts/embed-backfill.mjs stale` (its header names the environment it needs).
Then through `execute_sql`: `select count(*) from public.profiles where embedding_stale and verification_status in ('verified_student','verified_alumni','trusted_member') and visibility <> 'private';`
Expected: the same number as before Step 6 (note it first), normally 0.

- [ ] **Step 8: Regenerate the types and commit**

Write the output of `generate_typescript_types` to `types/database.types.ts`.
Run: `npm run typecheck; npm test`
Expected: PASS.

```powershell
git add supabase types
git commit -m "Place verified members in batches and sections from the directory (D-060)"
```

---

### Task 3: Rules for new claims (written now, applied at the release)

**Files:**
- Create: `supabase/migrations/20261204110000_claim_rules.sql`
- Create: `supabase/tests/015_claim_rules.test.sql`
- Modify: `supabase/tests/002_verification_flow.test.sql`, `supabase/tests/012_reviewer_deletion.test.sql`

**Interfaces:**
- Consumes: the `claimed_section_*` columns from Task 2.
- Produces: trigger `verification_requests_check_new`; every refusal is SQLSTATE `23514` with its own message.

Postgres runs a `BEFORE INSERT` trigger before row security's `WITH CHECK` and before table checks. So a test aimed at one of those must insert a claim that is valid in every other way, or it will fail, or pass, for the wrong reason. The trigger leaves empty values to the existing checks.

- [ ] **Step 1: Write the failing test**

`supabase/tests/015_claim_rules.test.sql`:

```sql
-- =============================================================================
-- IIUC Connect — pgTAP tests: what a new claim must look like (D-060)
-- Runs inside one transaction that is rolled back.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;

insert into _tap_out (line) select extensions.plan(11);

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select ('d1500000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'rules' || n || '@test.invalid', now()
  from generate_series(1, 3) n;

create function pg_temp.claim(p_id text, p_dept text, p_batch text, p_letter text, p_gender text,
                              p_kind public.affiliation default 'student')
returns void language sql as $$
  insert into public.verification_requests
    (method, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch,
     claimed_graduation_year, claimed_section_letter, claimed_section_gender)
  values ('document', p_kind, p_id, p_dept, p_batch, case when p_kind = 'alumni' then 2019 end, p_letter, p_gender)
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d1500000-0000-4000-8000-000000000001","role":"authenticated"}', true);

insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'EEE', '55', 'D', 'M') $$, '23514', 'only CSE is open', 'another department is refused');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'cse', '55', 'D', 'M') $$, '23514', 'only CSE is open', 'so is another spelling');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'CSE', '2022', 'D', 'M') $$, '23514', 'a batch is a number such as 55', 'a year is not a batch');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'CSE', '055', 'D', 'M') $$, '23514', 'a batch is a number such as 55', 'nor is 055');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('t150001', 'CSE', '55', 'D', 'M') $$, '23514', 'a student ID is written in capitals', 'a lower-case ID is refused');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim(' T150001', 'CSE', '55', 'D', 'M') $$, '23514', 'a student ID is written in capitals', 'so is one with a space');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'CSE', '55', null, null) $$, '23514', 'a student gives their section', 'a student must give a section');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.claim('T150001', 'CSE', '30', 'D', null, 'alumni') $$, '23514', null, 'half a section is refused');
insert into _tap_out (line) select extensions.lives_ok(
  $$ select pg_temp.claim('T150001', 'CSE', '55', 'D', 'M') $$, 'a complete student claim is accepted');

select set_config('request.jwt.claims', '{"sub":"d1500000-0000-4000-8000-000000000002","role":"authenticated"}', true);
insert into _tap_out (line) select extensions.lives_ok(
  $$ select pg_temp.claim('T150002', 'CSE', '30', null, null, 'alumni') $$, 'a graduate may leave the section out');
select set_config('request.jwt.claims', '{"sub":"d1500000-0000-4000-8000-000000000003","role":"authenticated"}', true);
insert into _tap_out (line) select extensions.lives_ok(
  $$ select pg_temp.claim('T150003', 'CSE', '30', 'D', 'F', 'alumni') $$, 'or give it');

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
```

- [ ] **Step 2: Run it and see it fail**

Through `execute_sql`. Expected: `not ok` for the department, batch, ID and missing-section lines.

- [ ] **Step 3: Write the migration**

`supabase/migrations/20261204110000_claim_rules.sql`:

```sql
-- =============================================================================
-- IIUC Connect — rules for new claims (D-060)
--
-- CSE only, a plain batch number, one spelling of a student ID, and a section
-- for students. A trigger and not CHECK constraints: a check also runs when an
-- old, decided claim is touched by the foreign key that clears a deleted
-- reviewer (D-053), and would block that deletion. Empty values are left to the
-- checks the table already has.
-- =============================================================================
create function private.verification_requests_check_new()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.claimed_department <> 'CSE' then
    raise exception 'only CSE is open' using errcode = '23514';
  end if;
  if new.claimed_batch !~ '^[1-9][0-9]{0,2}$' then
    raise exception 'a batch is a number such as 55' using errcode = '23514';
  end if;
  if new.claimed_student_id <> upper(btrim(new.claimed_student_id)) then
    raise exception 'a student ID is written in capitals' using errcode = '23514';
  end if;
  if new.claimed_affiliation = 'student' and new.claimed_section_letter is null then
    raise exception 'a student gives their section' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.verification_requests_check_new() from public;

create trigger verification_requests_check_new
  before insert on public.verification_requests
  for each row execute function private.verification_requests_check_new();
```

- [ ] **Step 4: Make the older tests' claims valid**

In 002 and 012, every student claim gains a section, and `EEE`, `BBA` and `LAW` become `CSE`. No expected code or message changes. Run this once from the repository root:

```powershell
@'
import io, re
for name in ("002_verification_flow", "012_reviewer_deletion"):
    path = f"supabase/tests/{name}.test.sql"
    s = io.open(path, encoding="utf-8", newline="").read()
    s = re.sub(r"'(EEE|BBA|LAW)'(, '\d+'\))", r"'CSE'\2", s)
    # Student claims only: the graduate ones end in a year or test a missing year.
    pattern = re.compile(
        r"(claimed_department, claimed_batch)(\)\s+values \([^)]*'student', (?:'[^']*'|null), 'CSE', '\d+')\)")
    s, n = pattern.subn(r"\1, claimed_section_letter, claimed_section_gender\2, 'D', 'M')", s)
    print(name, n)
    io.open(path, "w", encoding="utf-8", newline="").write(s)
'@ | python -
git diff --stat supabase/tests
```

Expected: `002_verification_flow 13` and `012_reviewer_deletion 1` (count the student inserts with `Select-String "'student'"` and make sure the numbers agree). Read the whole diff: only column lists, values and department names may change.

Then add the expected message to the one test that expects `22023` from an insert, so that no other error can satisfy it. In 002, "a member who has not confirmed their email cannot submit a claim" becomes:

```sql
  '22023', 'invalid verification transition: unverified -> affiliation_pending',
  'a member who has not confirmed their email cannot submit a claim');
```

- [ ] **Step 5: Run 001, 002, 012, 014 and 015 with the rules in place**

Do not apply the migration yet: the live form has no section box. Through `execute_sql`, run each file with the text of `20261204110000_claim_rules.sql` pasted straight after its first `begin;`.
Expected: no `not ok` line in any of them.

- [ ] **Step 6: Commit**

```powershell
git add supabase
git commit -m "Check new claims: CSE, batch number, ID spelling, section (D-060)"
```

---

### Task 4: Section on the claim form

**Files:**
- Modify: `lib/verification/claim.ts`, `lib/verification/claim.test.ts`, `lib/verification/form-state.ts`, `app/(app)/verify/actions.ts`, `app/(app)/verify/claim-form.tsx`, `app/(app)/verify/page.tsx`

**Interfaces:**
- Consumes: `parseSection`, `sectionCode`, `BATCH`, `STUDENT_ID`, `Section` from Task 1.
- Produces: `claimSchema` output gains `section: Section | null` and loses `department`; `DEPARTMENT = "CSE"` exported from `lib/verification/claim.ts`.

- [ ] **Step 1: Write the failing tests**

In `lib/verification/claim.test.ts`, replace `department: "CSE",` in the `student` fixture with `section: "4DM",`; in the last test replace `{ ...student, department: null }` with `{ ...student, batch: null }`; and add inside `describe("claimSchema")`:

```ts
  it("reads the section and drops the semester", () => {
    expect(claimSchema.parse(student).section).toEqual({ letter: "D", gender: "M" });
  });

  it.each(["", "  ", null, undefined])("requires a section from a student (%j)", (section) => {
    const result = claimSchema.safeParse({ ...student, section });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["section"]);
  });

  it.each(["", null, undefined])("lets a graduate leave the section out (%j)", (section) => {
    expect(claimSchema.parse({ ...alumnus, section }).section).toBeNull();
  });

  it.each(["D", "4D", "boys"])("refuses the section %s from anyone", (section) => {
    expect(claimSchema.safeParse({ ...student, section }).success).toBe(false);
    expect(claimSchema.safeParse({ ...alumnus, section }).success).toBe(false);
  });

  it.each(["", "2022", "055", "55th"])("refuses the batch %j", (batch) => {
    expect(claimSchema.safeParse({ ...student, batch }).success).toBe(false);
  });
```

- [ ] **Step 2: Run and see them fail**

Run: `npx vitest run lib/verification/claim.test.ts`
Expected: FAIL on the section and batch tests.

- [ ] **Step 3: Change the schema**

In `lib/verification/claim.ts`, add to the imports and constants:

```ts
import { BATCH, STUDENT_ID, parseSection } from "@/lib/groups/section";

/** The only department open for now (D-060). The database holds new claims to it. */
export const DEPARTMENT = "CSE";
```

In the object, replace the `studentId` pattern, and the `department` and `batch` lines:

```ts
    studentId: z
      .string({ error: "Enter your student ID." })
      .trim()
      .toUpperCase()
      .regex(STUDENT_ID, {
        error: "Use 3 to 20 letters, numbers, / or -.",
      }),
    batch: z
      .string({ error: "Enter your batch." })
      .trim()
      .regex(BATCH, { error: "Enter the batch number only, for example 55." }),
    // Required for students, optional for graduates (checked below).
    section: z.string().trim().nullish(),
```

Replace `.superRefine(...)` and `.transform(...)`:

```ts
  .superRefine((claim, ctx) => {
    if (claim.section ? !parseSection(claim.section) : claim.affiliation === "student") {
      ctx.addIssue({
        code: "custom",
        path: ["section"],
        message: "Enter your section as on your routine, for example 4DM.",
      });
    }
    if (claim.affiliation !== "alumni") return;

    const year = claim.graduationYear ?? "";
    const thisYear = new Date().getFullYear();
    if (
      !/^\d{4}$/.test(year) ||
      Number(year) < FIRST_YEAR ||
      Number(year) > thisYear
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["graduationYear"],
        message: `Enter the year you graduated, from ${FIRST_YEAR} to ${thisYear}.`,
      });
    }
  })
  .transform((claim) => ({
    ...claim,
    section: claim.section ? parseSection(claim.section) : null,
    graduationYear:
      claim.affiliation === "alumni" ? Number(claim.graduationYear) : undefined,
  }));
```

In `lib/verification/form-state.ts`, replace `| "department"` with `| "section"`.

- [ ] **Step 4: Change the action**

In `app/(app)/verify/actions.ts`: import `DEPARTMENT` beside `claimSchema`; in `FIELDS` replace `"department"` with `"section"`; in the insert replace the department line and add the section:

```ts
      claimed_department: DEPARTMENT,
      claimed_batch: claim.batch,
      claimed_section_letter: claim.section?.letter ?? null,
      claimed_section_gender: claim.section?.gender ?? null,
```

- [ ] **Step 5: Change the form**

In `app/(app)/verify/claim-form.tsx`, import `DEPARTMENT` with the other claim constants. In the `ErrorSummary` fields, replace the department line with `["section", `${id}-section`, "Section"],` placed after batch. Replace the section's opening line and the two fields for department and batch:

```tsx
      <FormSection
        title="Your studies"
        note={`IIUC Connect is open to ${DEPARTMENT} students and graduates for now. The graduation year is asked only of graduates.`}
      >
```

```tsx
        <Field id={`${id}-batch`} label="Batch" error={errors.batch?.[0]}>
          <input
            id={`${id}-batch`}
            name="batch"
            type="text"
            inputMode="numeric"
            required
            maxLength={3}
            autoComplete="off"
            defaultValue={values.batch}
            {...aria(`${id}-batch`, errors.batch?.[0], false)}
            className="field"
          />
        </Field>
        <Field
          id={`${id}-section`}
          label="Section"
          optional={affiliation === "alumni"}
          hint="As on your routine, for example 4DM. Only you, admins and your section's group can see it."
          hintBelow
          error={errors.section?.[0]}
        >
          <input
            id={`${id}-section`}
            name="section"
            type="text"
            required={affiliation === "student"}
            maxLength={4}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            defaultValue={values.section}
            {...aria(`${id}-section`, errors.section?.[0], true)}
            className="field"
          />
        </Field>
```

Spec check: the department is "shown as CSE and cannot be changed". The note does that; there is no disabled input, because a disabled box is skipped by the keyboard and reads as broken.

- [ ] **Step 6: Change the verification page**

In `app/(app)/verify/page.tsx`: add `claimed_section_letter, claimed_section_gender` to the requests `select`; replace `"Your department and batch",` with `"Your batch and section, for example 55 and 4DM",`; in the pending list after Batch add:

```tsx
              {latest.claimed_section_letter && latest.claimed_section_gender ? (
                <Item label="Section">
                  {sectionCode(latest.claimed_section_letter, latest.claimed_section_gender)}
                </Item>
              ) : null}
```

with `import { sectionCode } from "@/lib/groups/section";`.

- [ ] **Step 7: Run the checks and commit**

Run: `npx vitest run lib/verification; npm run typecheck; npm run lint`
Expected: PASS.

```powershell
git add lib app
git commit -m "Ask for the section when a member verifies (D-060)"
```

---

### Task 5: Directory check in the admin queue

**Files:**
- Modify: `app/(app)/admin/verifications/page.tsx`

**Interfaces:**
- Consumes: `compareWithDirectory`, `sectionCode` (Task 1); `student_directory` (Task 2).

- [ ] **Step 1: Load the directory rows**

Add to the imports:

```tsx
import { type DirectoryMatch, compareWithDirectory } from "@/lib/groups/match";
import { sectionCode } from "@/lib/groups/section";
```

Add `claimed_section_letter, claimed_section_gender` to the requests `select`. After the signed links are made, add:

```tsx
  const studentIds = requests.flatMap((r) => (r.claimed_student_id ? [r.claimed_student_id] : []));
  const { data: directory, error: directoryError } = studentIds.length
    ? await supabase
        .from("student_directory")
        .select("student_id, full_name, batch, section_letter, section_gender")
        .in("student_id", studentIds)
    : { data: [], error: null };
  const directoryRow = new Map((directory ?? []).map((d) => [d.student_id, d] as const));
```

- [ ] **Step 2: Show the result under each claim**

After the student ID paragraph:

```tsx
                <p className="text-muted">
                  Section{" "}
                  <span className="font-medium text-foreground">
                    {request.claimed_section_letter && request.claimed_section_gender
                      ? sectionCode(request.claimed_section_letter, request.claimed_section_gender)
                      : "not given"}
                  </span>
                </p>
                {directoryError ? (
                  <p className="text-sm font-semibold text-danger">
                    The directory could not be checked. Refresh the page before you decide.
                  </p>
                ) : (
                  <DirectoryLine
                    match={compareWithDirectory(
                      {
                        batch: request.claimed_batch,
                        section:
                          request.claimed_section_letter && request.claimed_section_gender
                            ? sectionCode(request.claimed_section_letter, request.claimed_section_gender)
                            : null,
                      },
                      directoryRow.get(request.claimed_student_id ?? ""),
                    )}
                  />
                )}
```

At the end of the file:

```tsx
/** What the official directory says about this student ID. */
function DirectoryLine({ match }: { match: DirectoryMatch }) {
  if (match.kind === "missing") {
    return (
      <p className="text-sm text-muted">Not in the directory. If you approve, their section waits.</p>
    );
  }
  const says = `${match.name}, batch ${match.batch}, section ${match.section}`;
  return match.kind === "match" ? (
    <p className="text-sm font-semibold text-brand">Matches the directory: {says}.</p>
  ) : (
    <p className="text-sm font-semibold text-warn">
      Differs from the directory, which says {says}. If you approve, the directory&apos;s batch and section are used.
    </p>
  );
}
```

In the "Before you approve" list, replace `"The student ID, department and batch match what they typed.",` with:

```tsx
            "The student ID on the card is the one they typed, and the card is theirs.",
            "The directory's name for that ID is the same person. Spellings may vary.",
```

- [ ] **Step 3: Run the checks and commit**

Run: `npm run typecheck; npm run lint`
Expected: PASS. The browser check is in Task 8.

```powershell
git add app
git commit -m "Show what the directory says beside each claim (D-060)"
```

---

### Task 6: Admin directory page

**Files:**
- Create: `lib/groups/form-state.ts`, `app/(app)/admin/directory/page.tsx`, `app/(app)/admin/directory/actions.ts`, `app/(app)/admin/directory/forms.tsx`
- Modify: `app/(app)/dashboard/page.tsx:74-77`, `.gitignore`

**Interfaces:**
- Consumes: `parseDirectoryCsv`, `DIRECTORY_MAX_BYTES`, `BATCH`, and the Task 2 functions.
- Produces: the page `/admin/directory`.

- [ ] **Step 1: Write the state type and the actions**

`lib/groups/form-state.ts`:

```ts
/** Shared by the admin directory forms and the server actions behind them. */
export type DirectoryFormState = {
  status: "idle" | "done" | "error";
  message?: string;
  /** Faults in an uploaded file, each naming its line. */
  faults?: string[];
};
```

`app/(app)/admin/directory/actions.ts`:

```ts
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentAdmin } from "@/lib/auth/admin";
import { DIRECTORY_MAX_BYTES, parseDirectoryCsv } from "@/lib/groups/directory-csv";
import type { DirectoryFormState } from "@/lib/groups/form-state";
import { BATCH } from "@/lib/groups/section";
import { createClient } from "@/lib/supabase/server";

const PAGE = "/admin/directory";
const error = (message: string, faults?: string[]): DirectoryFormState => ({ status: "error", message, faults });

const countsSchema = z.object({
  added: z.number(),
  changed: z.number(),
  unchanged: z.number(),
  confirmed: z.number(),
  attention: z.number(),
});

/** The file is read in memory and not stored. The database checks every row again. */
export async function importDirectory(
  _previous: DirectoryFormState,
  formData: FormData,
): Promise<DirectoryFormState> {
  if (!(await getCurrentAdmin())) redirect("/dashboard");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return error("Choose the CSV file.");
  if (file.size > DIRECTORY_MAX_BYTES) return error("The file is larger than 1 MB.");

  const parsed = parseDirectoryCsv(await file.text());
  if (!parsed.ok) return error("Nothing was saved. Fix these and upload the file again.", parsed.errors);

  const supabase = await createClient();
  const { data, error: failed } = await supabase.rpc("import_student_directory", { p_rows: parsed.rows });
  const counts = countsSchema.safeParse(data);
  if (failed || !counts.success) {
    console.error("directory import failed:", failed?.code ?? "unexpected result");
    return error("We could not save the directory. Nothing changed. Try again.");
  }

  revalidatePath(PAGE);
  const c = counts.data;
  return {
    status: "done",
    message: `${c.added} added, ${c.changed} changed, ${c.unchanged} unchanged. Sections confirmed: ${c.confirmed}. To look at below: ${c.attention}.`,
  };
}

export async function applyPlacement(
  _previous: DirectoryFormState,
  formData: FormData,
): Promise<DirectoryFormState> {
  if (!(await getCurrentAdmin())) redirect("/dashboard");

  const userId = z.uuid().safeParse(formData.get("userId"));
  if (!userId.success) return error("Refresh the page and try again.");

  const supabase = await createClient();
  const { error: failed } = await supabase.rpc("apply_directory_placement", { p_user_id: userId.data });
  if (failed) {
    if (failed.code === "42501") return error("This is your own account, so another admin must do it.");
    if (failed.code === "22023") return error("The directory no longer holds this member. Refresh the page.");
    console.error("placement failed:", failed.code);
    return error("We could not save this. Nothing changed. Try again.");
  }
  revalidatePath(PAGE);
  return { status: "done", message: "Saved." };
}

const batchSchema = z.object({
  userId: z.uuid({ error: "Choose a member." }),
  batch: z.string().trim().regex(BATCH, { error: "Enter the batch number only, for example 55." }),
  reason: z
    .string()
    .trim()
    .min(5, { error: "Write the reason, in a few words." })
    .max(500, { error: "Use 500 characters or fewer." }),
});

export async function correctBatch(
  _previous: DirectoryFormState,
  formData: FormData,
): Promise<DirectoryFormState> {
  if (!(await getCurrentAdmin())) redirect("/dashboard");

  const parsed = batchSchema.safeParse(
    Object.fromEntries(["userId", "batch", "reason"].map((f) => [f, formData.get(f) ?? ""])),
  );
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Check the form and try again.");

  const supabase = await createClient();
  const { error: failed } = await supabase.rpc("correct_batch", {
    p_user_id: parsed.data.userId,
    p_batch: parsed.data.batch,
    p_reason: parsed.data.reason,
  });
  if (failed) {
    if (failed.code === "42501") return error("This is your own account, so another admin must do it.");
    if (failed.code === "22023") {
      return error("The directory holds this student. Upload a corrected row instead.");
    }
    console.error("batch correction failed:", failed.code);
    return error("We could not save this. Nothing changed. Try again.");
  }
  revalidatePath(PAGE);
  return { status: "done", message: "Batch corrected." };
}
```

- [ ] **Step 2: Write the forms**

`app/(app)/admin/directory/forms.tsx`:

```tsx
"use client";

import { useActionState, useId } from "react";

import { FileDrop } from "@/components/form/file-drop";
import { Alert } from "@/components/ui/feedback";
import type { DirectoryFormState } from "@/lib/groups/form-state";

import { Field, aria } from "../../field";

import { applyPlacement, correctBatch, importDirectory } from "./actions";

const idle: DirectoryFormState = { status: "idle" };

function Result({ state }: { state: DirectoryFormState }) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <Alert tone={state.status === "done" ? "success" : "danger"}>
      <p>{state.message}</p>
      {state.faults ? (
        <ul className="mt-2 list-disc pl-5">
          {state.faults.map((fault) => (
            <li key={fault}>{fault}</li>
          ))}
        </ul>
      ) : null}
    </Alert>
  );
}

export function ImportForm() {
  const [state, action, pending] = useActionState(importDirectory, idle);
  const id = useId();
  return (
    <form action={action} className="flex flex-col gap-4">
      <Result state={state} />
      <Field
        id={`${id}-file`}
        label="CSV file"
        hint="First row: student_id,full_name,batch,section. Section as 4DM or DM. Up to 5,000 students and 1 MB."
      >
        <FileDrop>
          <input
            id={`${id}-file`}
            name="file"
            type="file"
            required
            accept=".csv,text/csv"
            {...aria(`${id}-file`, undefined, true)}
            className="field px-2 py-2.5 sm:px-4 file:mr-2 sm:file:mr-4 file:rounded-lg file:border-0 file:bg-surface file:px-3 file:py-2 file:text-sm file:font-medium file:text-foreground"
          />
        </FileDrop>
      </Field>
      <button type="submit" disabled={pending} className="button button-primary self-start">
        {pending ? "Uploading…" : "Upload the directory"}
      </button>
    </form>
  );
}

export function ApplyForm({ userId, name }: { userId: string; name: string }) {
  const [state, action, pending] = useActionState(applyPlacement, idle);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Result state={state} />
      <input type="hidden" name="userId" value={userId} />
      <button type="submit" disabled={pending} className="button button-quiet self-start">
        {pending ? "Saving…" : "Use the directory's details"}
        <span className="sr-only"> for {name}</span>
      </button>
    </form>
  );
}

export function BatchForm({ members }: { members: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState(correctBatch, idle);
  const id = useId();
  return (
    <form action={action} className="flex flex-col gap-4">
      <Result state={state} />
      <Field id={`${id}-member`} label="Member">
        <select id={`${id}-member`} name="userId" required defaultValue="" className="field">
          <option value="" disabled>
            Choose a member
          </option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id={`${id}-batch`} label="Correct batch">
        <input
          id={`${id}-batch`}
          name="batch"
          type="text"
          inputMode="numeric"
          required
          maxLength={3}
          autoComplete="off"
          className="field"
        />
      </Field>
      <Field id={`${id}-reason`} label="Reason" hint="Kept in the log. The member can read it.">
        <input
          id={`${id}-reason`}
          name="reason"
          type="text"
          required
          maxLength={500}
          autoComplete="off"
          {...aria(`${id}-reason`, undefined, true)}
          className="field"
        />
      </Field>
      <button type="submit" disabled={pending} className="button button-primary self-start">
        {pending ? "Saving…" : "Correct the batch"}
      </button>
    </form>
  );
}
```

- [ ] **Step 3: Write the page**

`app/(app)/admin/directory/page.tsx`:

```tsx
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { VERIFIED_STATUSES } from "@/lib/verification/status";

import { ApplyForm, BatchForm, ImportForm } from "./forms";

export const metadata: Metadata = { title: "Student directory" };

const MEMBERS_SHOWN = 500;

export default function StudentDirectoryPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-2xl" />}>
      <Directory />
    </Suspense>
  );
}

async function Directory() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");

  const supabase = await createClient();
  const [held, latest, differences, members] = await Promise.all([
    supabase.from("student_directory").select("student_id", { count: "exact", head: true }),
    supabase
      .from("student_directory")
      .select("updated_at")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.rpc("directory_differences"),
    supabase
      .from("profiles")
      .select("id, full_name, batch")
      .in("verification_status", [...VERIFIED_STATUSES])
      .neq("id", admin.id)
      .order("full_name")
      .limit(MEMBERS_SHOWN),
  ]);

  if (held.error || latest.error || differences.error || members.error) {
    return <Alert tone="danger">We could not load the directory. Refresh the page to try again.</Alert>;
  }

  const count = held.count ?? 0;
  const last = latest.data
    ? new Date(latest.data.updated_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Dhaka",
      })
    : null;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        motif="check"
        title="Student directory"
        description="The official list that confirms which section a student is in. It is real people's data: never share the file."
        actions={<Badge>{count} students held</Badge>}
      />

      <Card as="section" className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">Upload the list</h2>
        <p className="text-muted">
          {last ? `Last updated on ${last}. ` : "No list has been uploaded yet, so every section is waiting. "}
          An upload adds and corrects students. It never removes anyone, and it never moves a member whose section is
          already confirmed.
        </p>
        <ImportForm />
      </Card>

      <section aria-labelledby="look-heading" className="flex flex-col gap-4">
        <h2 id="look-heading" className="text-xl font-bold">
          Members to look at
        </h2>
        {differences.data.length === 0 ? (
          <EmptyState
            icon="shield-check"
            title="Nothing to settle."
            description="Members whose details differ from the directory appear here."
          />
        ) : (
          <ul className="flex flex-col gap-4">
            {differences.data.map((d) => (
              <Card as="li" key={d.user_id} className="flex flex-col gap-4">
                <div>
                  <h3 className="text-lg font-bold break-words">{d.member_name || "Name not given"}</h3>
                  <p className="text-muted">Student ID {d.student_id}</p>
                </div>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm text-muted">On IIUC Connect</dt>
                    <dd className="font-medium">
                      Batch {d.member_batch ?? "not set"}, section {d.member_section ?? "not given"}
                      {d.confirmed ? "" : " (waiting)"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted">In the directory</dt>
                    <dd className="font-medium break-words">
                      {d.directory_name}, batch {d.directory_batch}, section {d.directory_section}
                    </dd>
                  </div>
                </dl>
                {d.user_id === admin.id ? (
                  <p className="text-sm text-muted">This is your own account, so another admin must settle it.</p>
                ) : (
                  <ApplyForm userId={d.user_id} name={d.member_name || "this member"} />
                )}
              </Card>
            ))}
          </ul>
        )}
      </section>

      <Card as="section" className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">Correct a batch</h2>
        <p className="text-muted">
          Only for a member the directory does not hold. For anyone else, upload a corrected row.
        </p>
        <BatchForm
          members={members.data.map((m) => ({
            id: m.id,
            label: `${m.full_name || "Name not given"}, batch ${m.batch ?? "not set"}`,
          }))}
        />
      </Card>

      <Link href="/dashboard" className="self-start">
        Back to Home
      </Link>
    </div>
  );
}
```

- [ ] **Step 4: Link it and ignore private files**

In `app/(app)/dashboard/page.tsx` replace the `adminLink` value:

```tsx
  const adminLink =
    profile.role === "admin" ? (
      <span className="flex flex-wrap gap-x-5 gap-y-2">
        <Link href="/admin/verifications">Review verification requests</Link>
        <Link href="/admin/directory">Student directory</Link>
      </span>
    ) : null;
```

Append to `.gitignore`:

```
# The official student directory is personal data and this repository is public (D-060)
private-data/
```

- [ ] **Step 5: Run the checks and commit**

Run: `npm run typecheck; npm run lint; npm run build`
Expected: PASS, and `/admin/directory` in the build's route list.

```powershell
git add app lib .gitignore
git commit -m "Add the admin page that loads the student directory (D-060)"
```

---

### Task 7: Your groups, and the wording

**Files:**
- Modify: `app/(app)/profile/page.tsx`, `app/privacy/page.tsx`, `app/about/page.tsx:23`, `app/(auth)/sign-up/page.tsx:33`, `components/content/faq-data.tsx:55`

**Interfaces:**
- Consumes: `public.my_groups()` (Task 2), `sectionLabel` (Task 1).

- [ ] **Step 1: Load and show the groups**

In `app/(app)/profile/page.tsx`, import `sectionLabel` from `@/lib/groups/section`. After `const visibility = ...`:

```tsx
  const { data: groups, error: groupsError } = verified
    ? await supabase.rpc("my_groups").maybeSingle()
    : { data: null, error: null };
```

Before the last `<ul className="cascade grid gap-4 md:grid-cols-3">`:

```tsx
        {verified ? (
          <Card as="section" className="flex flex-col gap-4">
            <div>
              <h2 className="text-xl font-extrabold">Your groups</h2>
              <p className="mt-1 text-sm text-muted">
                They come from your verified details. Other members cannot see your section here.
              </p>
            </div>
            {groupsError || !groups ? (
              <Alert tone="danger">We could not load your groups. Refresh the page to try again.</Alert>
            ) : (
              <ul className="flex flex-col gap-3">
                <Group name="CSE community" detail="Every verified member" />
                {groups.batch ? (
                  <Group name={`Batch ${groups.batch}`} detail="Everyone in your batch" />
                ) : (
                  <Group name="Batch" detail="Your batch is not set. Ask an admin to add it." waiting />
                )}
                {groups.section_letter && groups.section_gender ? (
                  <Group
                    name={sectionLabel(groups.section_letter, groups.section_gender)}
                    detail="Only your section"
                  />
                ) : groups.section_waiting ? (
                  <Group
                    name="Section"
                    detail="Waiting for confirmation. It opens when the official student list confirms it."
                    waiting
                  />
                ) : null}
              </ul>
            )}
          </Card>
        ) : null}
```

At the end of the file:

```tsx
function Group({ name, detail, waiting = false }: { name: string; detail: string; waiting?: boolean }) {
  return (
    <li className="flex items-start gap-3">
      <Icon name={waiting ? "clock" : "users"} className={`mt-1 size-5 shrink-0 ${waiting ? "text-muted" : "text-brand"}`} />
      <div className="min-w-0">
        <p className="font-semibold">{name}</p>
        <p className="text-sm text-muted">{detail}</p>
      </div>
    </li>
  );
}
```

- [ ] **Step 2: Update the privacy page**

In `app/privacy/page.tsx`, in `kept`, change the Verification detail to begin "The details you give (student ID, department, batch, section, graduation year), the document you attach," and after that row add:

```tsx
  ["The student list", "The official list of CSE students: student ID, name, batch and section. It includes students who have not joined. We use it only to confirm sections."],
```

In `seen`, after "Your student ID" add:

```tsx
  ["Your section", "You and admins. Sections are separate for men and women, so it is kept off your profile and out of search. Others in your section will know you are in it when you take part in its group."],
  ["The student list", "Admins only."],
```

- [ ] **Step 3: Update the other wording**

- `components/content/faq-data.tsx`: "Your student ID, department and batch (and your graduation year if you have graduated)" becomes "Your student ID, batch and section (and your graduation year if you have graduated)", and add the sentence "IIUC Connect is open to CSE students and graduates for now." at the start of that answer.
- `app/about/page.tsx`: "Give your student ID, department and batch," becomes "Give your student ID, batch and section,".
- `app/(auth)/sign-up/page.tsx`: "Send your student ID, department, batch and a photo or scan of a document." becomes "Send your student ID, batch, section and a photo or scan of a document. CSE only for now."

- [ ] **Step 4: Run the checks and commit**

Run: `npm run typecheck; npm run lint; npm test`
Expected: PASS.

```powershell
git add app components
git commit -m "Show members their groups and say who can see a section (D-060)"
```

---

### Task 8: Demo data and browser checks

**Files:**
- Create: `supabase/demo/demo_directory.sql`, `e2e/groups.py`
- Modify: `supabase/demo/demo_data.sql`, `supabase/demo/demo_data_more.sql`, `supabase/demo/demo_cleanup.sql`, `e2e/test_accounts.sql`, `e2e/forms.py:371`, `e2e/verify.py`

- [ ] **Step 1: Save the search results from before**

Run: `node scripts/semantic-eval.mjs > "$env:TEMP\eval_before.txt"` (its header names the environment it needs).

- [ ] **Step 2: Change the seeds**

In both seed files every department value becomes `'CSE'`. In `demo_data_more.sql` nothing else changes except the comment, because that text is the labelled set of the search evaluation.

```powershell
@'
import io, re
for name in ("demo_data", "demo_data_more"):
    path = f"supabase/demo/{name}.sql"
    s = io.open(path, encoding="utf-8", newline="").read()
    s, n = re.subn(r",'(?:law|pharmacy|bba|civil|english|eee|cse)',", ",'CSE',", s)
    print(name, n)
    if name == "demo_data":
        for old, new in (
            ("Radio and core network work at a mobile operator. Can talk about EEE to telecom careers.",
             "Core network software at a mobile operator. Can talk about moving from CSE into telecom."),
            ("Moved from BBA into product. Ask me about breaking into product roles.",
             "Moved from programming into product. Ask me about breaking into product roles."),
            ("'Farhana Islam','Law student','Interested in tech law and compliance.'",
             "'Farhana Islam','CSE student interested in cyber security','Learning network security and secure coding.'"),
            ("'Chattogram','Legal',array['Research','Writing']",
             "'Chattogram','Software',array['Networking','Linux','Python']"),
        ):
            assert s.count(old) == 1, old
            s = s.replace(old, new)
    else:
        old = "-- Every row hangs off"
        assert s.count(old) == 1
        s = s.replace(old, "-- Everyone is CSE since D-060. The text stays as it was: it is what the evaluation is labelled by.\n" + old)
    io.open(path, "w", encoding="utf-8", newline="").write(s)
'@ | python -
git diff --stat supabase/demo
```

Expected: `demo_data 6`, `demo_data_more 64`.

- [ ] **Step 3: Write the made-up directory**

`supabase/demo/demo_directory.sql`:

```sql
-- Made-up student IDs and directory rows for the demo students (D-060). NOT a migration.
-- Run after demo_data.sql and demo_data_more.sql. Remove with demo_cleanup.sql.
-- Every ID starts with DEMO-, so no real student can match one. Remove these before the real
-- directory is loaded. Two students are left out on purpose, so "waiting" can be shown.
with s(id, code, letter, gender) as (values
  ('d3000000-0000-4000-8000-000000000004'::uuid, 'DEMO-A04', 'E', 'F'),
  ('d3000000-0000-4000-8000-000000000006'::uuid, 'DEMO-A06', 'D', 'F'),
  ('d4000000-0000-4000-8000-000000000007'::uuid, 'DEMO-B07', 'E', 'F'),
  ('d4000000-0000-4000-8000-000000000008'::uuid, 'DEMO-B08', 'E', 'M'),
  ('d4000000-0000-4000-8000-000000000015'::uuid, 'DEMO-B15', 'D', 'M'),
  ('d4000000-0000-4000-8000-000000000016'::uuid, 'DEMO-B16', 'D', 'F'),
  ('d4000000-0000-4000-8000-000000000023'::uuid, 'DEMO-B23', 'E', 'F'),
  ('d4000000-0000-4000-8000-000000000024'::uuid, 'DEMO-B24', 'E', 'M'),
  ('d4000000-0000-4000-8000-000000000031'::uuid, 'DEMO-B31', 'D', 'M'),
  ('d4000000-0000-4000-8000-000000000032'::uuid, 'DEMO-B32', 'D', 'F'),
  ('d4000000-0000-4000-8000-000000000039'::uuid, 'DEMO-B39', 'E', 'M'),
  ('d4000000-0000-4000-8000-000000000040'::uuid, 'DEMO-B40', 'E', 'F'),
  ('d4000000-0000-4000-8000-000000000047'::uuid, 'DEMO-B47', 'D', 'M'),
  ('d4000000-0000-4000-8000-000000000048'::uuid, 'DEMO-B48', 'D', 'F'),
  ('d4000000-0000-4000-8000-000000000055'::uuid, 'DEMO-B55', 'E', 'M'),
  ('d4000000-0000-4000-8000-000000000056'::uuid, 'DEMO-B56', 'E', 'F'),
  ('d4000000-0000-4000-8000-000000000063'::uuid, 'DEMO-B63', null, null),
  ('d4000000-0000-4000-8000-000000000064'::uuid, 'DEMO-B64', null, null)
),
ids as (
  update public.profile_private pp set student_id = s.code from s where pp.user_id = s.id returning pp.user_id
)
insert into public.student_directory (student_id, full_name, batch, section_letter, section_gender)
select s.code, p.full_name, p.batch, s.letter, s.gender
  from s join public.profiles p on p.id = s.id
 where s.letter is not null
on conflict (student_id) do nothing;

select count(*) filter (where private.place_from_directory(pp.user_id, null, 'directory_import')) as confirmed
  from public.profile_private pp where pp.student_id like 'DEMO-%';
```

Append to `supabase/demo/demo_cleanup.sql`:

```sql
delete from public.student_directory where student_id like 'DEMO-%';
```

- [ ] **Step 4: Update the hosted demo members**

The spec's approval covers this. Through `execute_sql`, first look: `select department, count(*) from public.profiles where id::text ~ '^d[34]000000-' group by 1;`. Then:

```sql
begin;
update public.profiles set department = 'CSE' where id::text ~ '^d[34]000000-' and department is distinct from 'CSE';
update public.profiles set bio = 'Core network software at a mobile operator. Can talk about moving from CSE into telecom.'
 where id = 'd3000000-0000-4000-8000-000000000002';
update public.profiles set bio = 'Moved from programming into product. Ask me about breaking into product roles.'
 where id = 'd3000000-0000-4000-8000-000000000003';
update public.profiles set headline = 'CSE student interested in cyber security',
       bio = 'Learning network security and secure coding.', industry = 'Software', skills = array['Networking','Linux','Python']
 where id = 'd3000000-0000-4000-8000-000000000006';
commit;
```

Then run `demo_directory.sql`. Expected: `confirmed` is 16.
Run: `node scripts/embed-backfill.mjs stale`, then the stale count from Task 2 Step 7. Expected: 0.

- [ ] **Step 5: Compare the search evaluation**

Run: `node scripts/semantic-eval.mjs > "$env:TEMP\eval_after.txt"; Compare-Object (Get-Content "$env:TEMP\eval_before.txt") (Get-Content "$env:TEMP\eval_after.txt")`
Expected: no difference in the scores. Department is not in the meaning text but it is in word search, so a changed line must be explained in the evidence file, not ignored.

- [ ] **Step 6: Add the test-account blocks**

Append to `e2e/test_accounts.sql`, above the "WHEN REAL MEMBERS" block:

```sql
-- BEFORE e2e/groups.py or e2e/verify.py: tmp-forms-1 is an admin for the length of the run only,
-- and tmp-forms-3 is a newcomer. Its password is not public, but demote it straight after.
update public.profiles set role = 'admin' where id = 'e2ef4000-0000-4000-8000-000000000001';

-- AFTER e2e/groups.py or e2e/verify.py, always. Run it before another run too.
begin;
update public.profiles set role = 'member' where id::text like 'e2ef4000-%';
delete from public.verification_requests where user_id = 'e2ef4000-0000-4000-8000-000000000003';
delete from public.member_sections where user_id = 'e2ef4000-0000-4000-8000-000000000003';
delete from public.student_directory where student_id like 'DEMO-E2E%';
update public.profile_private set student_id = null where user_id = 'e2ef4000-0000-4000-8000-000000000003';
select private.transition_verification(id, 'email_verified', null, 'e2e reset', null) from public.profiles
 where id = 'e2ef4000-0000-4000-8000-000000000003'
   and verification_status in ('affiliation_pending', 'verified_student', 'verified_alumni');
update public.profiles set affiliation = null, department = null, batch = null, graduation_year = null, visibility = 'private'
 where id = 'e2ef4000-0000-4000-8000-000000000003';
commit;
```

- [ ] **Step 7: Write the browser check**

`e2e/groups.py`:

```python
"""Verified groups (D-060): claim with a section, wait, be confirmed by the directory, settle a difference.

    FORMS_PASSWORD=... python e2e/groups.py     # against a server on :3000

Uses the lasting accounts. Run the two groups blocks of e2e/test_accounts.sql, before and after.
"""
import os
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
PASSWORD = os.environ["FORMS_PASSWORD"]
SHOTS = pathlib.Path(__file__).parent / "shots"
SHOTS.mkdir(exist_ok=True)
AXE = pathlib.Path(__file__).resolve().parents[1] / "node_modules" / "axe-core" / "axe.min.js"
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
ID = "DEMO-E2E-1"
failed = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""), flush=True)
    if not ok:
        failed.append(name)


def goto(page, path):
    page.goto(BASE + path)
    page.wait_for_load_state("networkidle")
    page.get_by_role("heading", level=1).first.wait_for(timeout=30000)
    page.wait_for_timeout(1200)


def sign_in(page, n):
    goto(page, "/sign-in")
    form = page.locator("main form:visible").first
    form.locator('input[type="email"]').fill(f"tmp-forms-{n}@example.com")
    form.locator('input[name="password"]').fill(PASSWORD)
    form.locator('button[type="submit"]').click()
    page.wait_for_url(re.compile("/dashboard"), timeout=30000)


def audit(page, name):
    page.add_script_tag(content=AXE.read_text(encoding="utf-8"))
    found = page.evaluate("tags => axe.run(document, {runOnly: {type: 'tag', values: tags}}).then(r => r.violations.map(v => v.id))", TAGS)
    check(f"{name}: no accessibility violations", not found, ", ".join(found))
    wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(f"{name}: nothing wider than the phone", wide <= 0, str(wide))
    page.screenshot(path=str(SHOTS / f"groups-{name}.png"), full_page=True)


def upload(page, text):
    goto(page, "/admin/directory")
    page.get_by_label("CSV file").set_input_files({"name": "list.csv", "mimeType": "text/csv", "buffer": text.encode()})
    page.get_by_role("button", name="Upload the directory").click()
    box = page.locator("main form").filter(has=page.get_by_label("CSV file")).locator('[role="status"], [role="alert"]').first
    box.wait_for(timeout=30000)
    return box.inner_text()


def csv(section, batch="55"):
    return f'student_id,full_name,batch,section\n{ID},"Newcomer, Tmp",{batch},{section}\n'


with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []

    def person(n):
        page = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True).new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        sign_in(page, n)
        return page

    new, adm = person(3), person(1)

    # 1. The claim
    goto(new, "/verify")
    form = new.locator("main form").filter(has=new.get_by_label("Student ID"))
    check("there is no department box", form.locator("[name=department]").count() == 0)
    check("the form says CSE only", "open to CSE" in form.inner_text())
    check("a student must give a section", form.locator("[name=section]").get_attribute("required") is not None)
    form.get_by_label("A graduate").check()
    check("a graduate need not", form.locator("[name=section]").get_attribute("required") is None)
    form.get_by_label("A current student").check()
    audit(new, "claim")
    form.get_by_label("Full name").fill("Tmp Newcomer")
    form.get_by_label("Student ID").fill(ID.lower())
    form.get_by_label("Batch").fill("55")
    form.get_by_label("Section").fill("4D")
    form.get_by_label("Photo or scan").set_input_files({"name": "id.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4\n" + b"0" * 200})
    form.get_by_role("button", name="Send for review").click()
    fault = form.locator("p[id$='-section-error']")
    fault.wait_for(timeout=30000)
    check("a section without M or F is refused", "4DM" in fault.inner_text())
    form.get_by_label("Section").fill("4dm")
    form.get_by_label("Photo or scan").set_input_files({"name": "id.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4\n" + b"0" * 200})
    form.get_by_role("button", name="Send for review").click()
    new.get_by_role("heading", name="Your request is being reviewed").wait_for(timeout=40000)
    check("the sent claim shows the section without the semester", re.search(r"Section\s+DM", new.inner_text("main")) is not None)

    # 2. Approved while the directory does not hold the ID
    goto(new, "/admin/directory")
    check("a member is sent away from the directory page", "/dashboard" in new.url, new.url)
    goto(adm, "/admin/verifications")
    card = adm.locator("li").filter(has=adm.get_by_text(ID)).first
    check("the queue says the ID is not in the directory", "Not in the directory" in card.inner_text())
    with adm.context.expect_page() as doc:
        card.get_by_role("link", name=re.compile("opens in a new tab")).click()
    doc.value.close()
    card.get_by_role("button", name="Approve", exact=True).click()
    card.get_by_role("button", name="Yes, approve").click()
    adm.get_by_text("Request approved.").wait_for(timeout=30000)
    goto(new, "/profile")
    text = new.inner_text("main")
    check("the member has the community and the batch", "CSE community" in text and "Batch 55" in text)
    check("their section waits", "Waiting for confirmation" in text and "Section D" not in text)
    audit(new, "waiting")

    # 3. The directory
    said = upload(adm, csv("4DM", "2022"))
    check("a faulty file is refused with its line", "Line 2" in said and "Nothing was saved" in said, said)
    said = upload(adm, csv("4DM"))
    check("a good file confirms the member", "1 added" in said and "Sections confirmed: 1" in said, said)
    audit(adm, "directory")
    goto(new, "/profile")
    check("the member sees their section", "Section D (male)" in new.inner_text("main"))

    # 4. A difference
    upload(adm, csv("4EM"))
    goto(new, "/profile")
    check("an upload does not move a confirmed member", "Section D (male)" in new.inner_text("main"))
    goto(adm, "/admin/directory")
    row = adm.locator("li").filter(has=adm.get_by_text(ID)).first
    check("the difference is listed", "section DM" in row.inner_text() and "section EM" in row.inner_text(), row.inner_text())
    audit(adm, "difference")
    row.get_by_role("button", name=re.compile("Use the directory's details")).click()
    adm.locator("li").filter(has=adm.get_by_text(ID)).first.wait_for(state="detached", timeout=30000)
    goto(new, "/profile")
    check("the directory's section is used", "Section E (male)" in new.inner_text("main"))
    audit(new, "confirmed")

    # 5. Not shown to others
    link = new.get_by_role("link", name=re.compile("as other members see it")).get_attribute("href")
    goto(adm, link)
    check("the member's page does not show the section", "Section E" not in adm.inner_text("main"))

    check("no page errors", not errors, "; ".join(errors)[:300])
    browser.close()

print(f"\n{len(failed)} failed")
sys.exit(1 if failed else 0)
```

- [ ] **Step 8: Update the two older scripts**

`e2e/forms.py`: replace `form.get_by_label("Department").fill("CSE")` with `form.get_by_label("Section").fill("4DM")`. Its field inventory changes on purpose: `department` goes, `section` comes. Say so in the evidence file.

`e2e/verify.py`: replace the account block and the department line, so that it uses the lasting accounts and no password from a public repository:

```python
"""End-to-end check of the verification flow against the dev server.

    FORMS_PASSWORD=... python e2e/verify.py

Uses the lasting accounts: tmp-forms-3 claims, tmp-forms-1 is the admin. Run the groups blocks of
e2e/test_accounts.sql before and after.
"""
import os
```

```python
MEMBER = ("tmp-forms-3@example.com", os.environ["FORMS_PASSWORD"])
ADMIN = ("tmp-forms-1@example.com", os.environ["FORMS_PASSWORD"])
```

In `fill_claim`, replace the department line with:

```python
    if not alumni:
        f.get_by_label("Section").fill("4DM")
```

and use the IDs `DEMO-E2E-2` (default `student_id`) and `DEMO-E2E-3` (the graduate), changing every `C201001` and `C190002` in the script to match.

- [ ] **Step 9: Run them**

Start `npm run dev` (through `preview_start` if in the app). Take the password from `.env.e2e.local` without printing it:

```powershell
$env:FORMS_PASSWORD = ((Get-Content .env.e2e.local | Select-String '^FORMS_PASSWORD=') -replace '^FORMS_PASSWORD=','').Trim('"')
python e2e/groups.py
```

Run the SQL blocks around each script: "before", the script, "after". Then `python e2e/verify.py`, then `python e2e/forms.py main` with that script's own blocks.
Expected: 0 failed in each. Look at every `groups-*.png` before calling it done: text cut off, boxes out of line and hints touching their field are not caught by the checks.

Finish with the "after" block and confirm: `select count(*) from public.profiles where role = 'admin' and id::text like 'e2ef4000-%';` is 0.

- [ ] **Step 10: Commit**

```powershell
git add supabase/demo e2e/groups.py e2e/verify.py e2e/forms.py e2e/test_accounts.sql
git commit -m "Check verified groups in the browser; make the demo members CSE (D-060)"
```

---

### Task 9: Release and records

**Files:**
- Create: `docs/evidence/2026-12-04_verified_groups_checks.txt` (use the real date)
- Modify: `docs/plan/Build_State.md`, `docs/plan/Decision_Log.md`, `docs/plan/Dev_Journal.md`, `docs/plan/Requirements.md`, `docs/plan/IIUC_Connect_Master_File_v2.md`, the spec's status line

- [ ] **Step 1: Everything green on the branch**

Run: `npm run lint; npm run typecheck; npm test; npm run build`
Then: `git push -u origin sprint-groups` and `gh run watch` on its CI run.
Expected: both CI jobs pass. The database job runs both migrations and all 14 pgTAP files on an empty database.

- [ ] **Step 2: Write the records**

- Evidence file: the commands and their real output for lint, typecheck, unit tests, each pgTAP file, the advisors before and after, the evaluation comparison and the three browser scripts; the departures listed at the top of this plan; what was not tested (a real phone, the real directory, a file of 5,000 rows unless it was tried).
- `Decision_Log.md`, D-060: status "Built", and under trade-offs: the 64 labelled demo members keep their old text; the admin running an import cannot confirm themselves, so two admins are needed for an admin who is a student.
- `Requirements.md`: one requirement each for claim rules, placement, the audience rule and the import, mapped to files 014 and 015 in that document's existing format.
- `Build_State.md`: latest migration, what exists, "Next: events and workshops"; `Dev_Journal.md`: what went wrong and how it was found; Master File row D-060 "Built"; spec status "Built".

```powershell
git add docs
git commit -m "Record the verified groups work (D-060)"
git push
```

- [ ] **Step 3: Release**

Order matters: the rules reach the database only when the new form is about to go live.

```sql
select count(*) from public.verification_requests where status = 'pending';
```

1. Through `execute_sql`, run the query above. If a claim is waiting, it still works: the rules apply only to new claims.
2. Merge and push:

```powershell
git checkout main
git pull --ff-only
git merge --no-ff sprint-groups -m "Merge sprint-groups: verified batches and sections (D-060)"
git push
```

3. When Vercel shows the deployment as ready, apply `20261204110000_claim_rules.sql` with `apply_migration` (name `claim_rules`). Applying it after the deployment, not before, means the old form never meets the new rules.
4. Run all pgTAP files through `execute_sql` and `get_advisors` (security). Expected: no `not ok`, no new error.

- [ ] **Step 4: Look at the live site**

Open `https://iiuc-connect.vercel.app/privacy` and `/sign-up` and confirm the new wording. Do not type a password on the live site; signed-in pages were checked on localhost against the same database. Check that CI passed on `main`.

- [ ] **Step 5: Tell the owner**

What was built, what was and was not tested, that the member whose batch was `2022` needs the right number (Student directory, "Correct a batch"), and that the official list with written permission is still needed.
