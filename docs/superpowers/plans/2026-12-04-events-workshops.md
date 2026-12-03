# Events and Workshops Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Verified CSE members organise get-togethers and workshops for all of CSE, their batch or their section; an admin approves each one before anyone else sees it.

**Architecture:** Four tables with row security that members can only read. Every change goes through a database function that checks its caller, so the limit, the copied audience, the last seat and the waiting list are decided in one place. The app adds `/events`, `/events/new`, `/events/[id]` and `/admin/events`, and shows events on Home and Mentoring.

**Tech Stack:** Next.js 16 (Cache Components), React 19, Supabase Postgres with row security and `pg_cron`, Zod 4, Vitest, pgTAP, Playwright (Python). No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-04-events-workshops-design.md`

**Not yet run:** the code below was written against the repository as it stood on 4 December and none of it has been run. Where a step fails, fix the code, not the assertion, and note it in the Dev Journal.

## Global Constraints

- The member sends only the kind of audience (`community`, `batch`, `section`). The database copies the batch and section from the member's own record.
- A section event is never readable by someone outside that section, except admins.
- Times are entered and shown in Bangladesh time (UTC+6, no daylight saving) and stored as `timestamptz`.
- Start at least 24 hours ahead (1 hour for an admin), at most 180 days; end after the start by at most 7 days; 1 to 1,000 seats; 3 events waiting or upcoming per member, no limit for admins.
- Notifications hold a kind and a link: no names, no typed text. `event_new` and `event_reminder` are never emailed.
- Words on screen: "Get-together", "Workshop", "Going", "Waiting list", "Waiting for approval". No developer words.
- No assertion in an existing test is weakened. No test account is created; reuse `tmp-forms-1` to `3` (D-059), admin only for the length of a run.
- Work on branch `sprint-events` (CI runs on `sprint-*`). Merge with a merge commit. Never force-push.
- Read `node_modules/next/dist/docs/` before using a Next.js API not already used in the repository.
- Run `npm run typecheck` in every task that touches TypeScript.
- Supabase project: `zhogqnudiosaqihzvkiq`. It is behind the live site, so both migrations only add things.

## File Structure

| File | Responsibility |
|---|---|
| `lib/events/schemas.ts` | What the create and change forms accept |
| `lib/events/format.ts` | Bangladesh time in and out of inputs; wording for audience, seats, types |
| `lib/events/messages.ts` | Plain sentences for the database's refusals |
| `lib/events/audience.ts` | The filter that keeps lists to the viewer's own groups |
| `lib/events/form-state.ts` | Form state types |
| `supabase/migrations/20261204150000_event_kinds.sql` | New notification kinds only |
| `supabase/migrations/20261204150100_events.sql` | Tables, functions, triggers, row security, scheduled jobs |
| `supabase/tests/016_events.test.sql` | The rules, refusal by refusal |
| `app/(app)/events/*` | List, create, one event, their actions and forms |
| `app/(app)/admin/events/*` | The approval queue |
| `scripts/events-last-seat.mjs` | Two members taking the last seat at once |
| `e2e/events.py` | The browser check |

---

### Task 1: Form rules and wording

**Files:**
- Create: `lib/events/schemas.ts`, `lib/events/format.ts`, `lib/events/messages.ts`, `lib/events/audience.ts`, `lib/events/form-state.ts`
- Test: `lib/events/schemas.test.ts`, `lib/events/format.test.ts`, `lib/events/audience.test.ts`

**Interfaces:**
- Consumes: `isHttpsLink` and `formatDhaka` from `lib/mentorship/time.ts`; `BATCH`, `sectionLabel` from `lib/groups/section.ts`.
- Produces: `EVENT_TYPES`, `EVENT_TYPE_LABEL`, `AUDIENCES`, `eventSchema` (output is the argument object of `create_event`), `changeSchema` (argument object of `update_event` without the event), `toDhakaInput(iso)`, `fromDhakaInput(value)`, `eventWhen(start, end)`, `audienceLabel(event)`, `seatsLabel(going, seats)`, `eventMessage(message, fallback)`, `audienceFilter(groups)`, `EventField`, `EventFormState`.

- [ ] **Step 1: Write the failing tests**

`lib/events/format.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { audienceLabel, eventWhen, fromDhakaInput, seatsLabel, toDhakaInput } from "./format";

describe("Bangladesh time in the form", () => {
  it("reads what the input holds as Bangladesh time", () => {
    expect(fromDhakaInput("2026-12-10T18:30")).toBe("2026-12-10T12:30:00.000Z");
  });
  it("writes a stored time back as the same wall clock", () => {
    expect(toDhakaInput("2026-12-10T12:30:00+00:00")).toBe("2026-12-10T18:30");
  });
  it("crosses midnight the right way", () => {
    expect(toDhakaInput("2026-12-10T20:15:00Z")).toBe("2026-12-11T02:15");
    expect(fromDhakaInput("2026-12-11T02:15")).toBe("2026-12-10T20:15:00.000Z");
  });
  it.each(["", "tomorrow", "2026-12-10", "2026-13-40T10:00", "2026-02-30T10:00", "2026-12-10T25:00", "2026-12-10T18:30Z"])(
    "refuses %j",
    (value) => expect(fromDhakaInput(value)).toBeNull(),
  );
});

describe("eventWhen", () => {
  it("gives the day once when it ends the same day", () => {
    expect(eventWhen("2026-12-10T12:30:00Z", "2026-12-10T14:00:00Z")).toBe("Thu 10 Dec, 6:30 pm to 8:00 pm");
  });
  it("gives both days when it ends on another", () => {
    expect(eventWhen("2026-12-10T12:30:00Z", "2026-12-11T14:00:00Z")).toBe("Thu 10 Dec, 6:30 pm to Fri 11 Dec, 8:00 pm");
  });
});

describe("wording", () => {
  const none = { batch: null, section_letter: null, section_gender: null };
  it("names the audience", () => {
    expect(audienceLabel({ audience: "community", ...none })).toBe("All of CSE");
    expect(audienceLabel({ audience: "batch", ...none, batch: "55" })).toBe("Batch 55");
    expect(audienceLabel({ audience: "section", batch: "55", section_letter: "D", section_gender: "F" })).toBe(
      "Batch 55, Section D (female)",
    );
  });
  it("counts seats", () => {
    expect(seatsLabel(0, null)).toBe("Nobody going yet");
    expect(seatsLabel(1, null)).toBe("1 going");
    expect(seatsLabel(12, 30)).toBe("12 going, 18 seats left");
    expect(seatsLabel(29, 30)).toBe("29 going, 1 seat left");
    expect(seatsLabel(30, 30)).toBe("30 going, full");
  });
});
```

`lib/events/audience.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { audienceFilter } from "./audience";

describe("audienceFilter", () => {
  it("gives everyone the community", () => {
    expect(audienceFilter(null)).toBe("audience.eq.community");
    expect(audienceFilter({ batch: null, section_letter: null, section_gender: null })).toBe("audience.eq.community");
  });
  it("adds the member's batch and section", () => {
    expect(audienceFilter({ batch: "55", section_letter: "D", section_gender: "F" })).toBe(
      "audience.eq.community,and(audience.eq.batch,batch.eq.55),and(audience.eq.section,batch.eq.55,section_letter.eq.D,section_gender.eq.F)",
    );
  });
  it("leaves the section out while it waits", () => {
    expect(audienceFilter({ batch: "55", section_letter: null, section_gender: null })).toBe(
      "audience.eq.community,and(audience.eq.batch,batch.eq.55)",
    );
  });
  it("never puts an odd value in the filter", () => {
    expect(audienceFilter({ batch: "55),id.gt.0", section_letter: "D", section_gender: "F" })).toBe("audience.eq.community");
  });
});
```

`lib/events/schemas.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { changeSchema, eventSchema } from "./schemas";

const good = {
  type: "gathering",
  title: "Batch 55 iftar",
  description: "An evening together on campus for everyone.",
  topic: "",
  speaker: "",
  startsAt: "2026-12-10T18:30",
  endsAt: "2026-12-10T20:00",
  place: "Central field",
  link: "",
  seats: "",
  audience: "batch",
};
const faults = (input: object) => {
  const parsed = eventSchema.safeParse(input);
  return parsed.success ? {} : Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message]));
};

describe("eventSchema", () => {
  it("gives the database's arguments", () => {
    expect(eventSchema.parse(good)).toEqual({
      p_type: "gathering",
      p_title: "Batch 55 iftar",
      p_description: "An evening together on campus for everyone.",
      p_starts_at: "2026-12-10T12:30:00.000Z",
      p_ends_at: "2026-12-10T14:00:00.000Z",
      p_audience: "batch",
      p_place: "Central field",
    });
  });
  it("takes a workshop with topic, speaker, link and seats", () => {
    expect(
      eventSchema.parse({
        ...good, type: "workshop", topic: " Git ", speaker: "Nadia Karim", place: "", link: "https://meet.example.com/a", seats: "30",
      }),
    ).toMatchObject({ p_topic: "Git", p_speaker: "Nadia Karim", p_link: "https://meet.example.com/a", p_seats: 30 });
  });
  it("needs a topic and speaker only for a workshop", () => {
    expect(faults({ ...good, type: "workshop" })).toMatchObject({ topic: expect.any(String), speaker: expect.any(String) });
    expect(eventSchema.parse({ ...good, topic: "left over", speaker: "left over" })).not.toHaveProperty("p_topic");
  });
  it("needs a place or a link", () => {
    expect(faults({ ...good, place: "" })).toHaveProperty("place");
  });
  it.each(["http://meet.example.com", "meet.example.com", "https://a:b@example.com", "javascript:alert(1)"])("refuses the link %s", (link) => {
    expect(faults({ ...good, link })).toHaveProperty("link");
  });
  it("needs an end after the start, within 7 days", () => {
    expect(faults({ ...good, endsAt: good.startsAt })).toHaveProperty("endsAt");
    expect(faults({ ...good, endsAt: "2026-12-18T18:30" })).toHaveProperty("endsAt");
  });
  it.each(["0", "1001", "2.5", "many", "-3"])("refuses %s seats", (seats) => {
    expect(faults({ ...good, seats })).toHaveProperty("seats");
  });
  it("refuses an audience or type it does not know", () => {
    expect(faults({ ...good, audience: "everyone" })).toHaveProperty("audience");
    expect(faults({ ...good, type: "party" })).toHaveProperty("type");
  });
  it("says what is missing from an empty form", () => {
    expect(Object.keys(faults({})).sort()).toEqual(["audience", "description", "endsAt", "startsAt", "title", "type"]);
  });
});

describe("changeSchema", () => {
  it("holds only what may change", () => {
    expect(changeSchema.parse({ ...good, seats: "40" })).toEqual({
      p_starts_at: "2026-12-10T12:30:00.000Z",
      p_ends_at: "2026-12-10T14:00:00.000Z",
      p_place: "Central field",
      p_seats: 40,
    });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run lib/events`
Expected: FAIL, the modules do not exist.

- [ ] **Step 3: Write the code**

`lib/events/format.ts`:

```ts
import { sectionLabel } from "@/lib/groups/section";

const ZONE = "Asia/Dhaka";

/** Same order as the database type. */
export const EVENT_TYPES = ["gathering", "workshop", "other"] as const;

export const EVENT_TYPE_LABEL: Record<(typeof EVENT_TYPES)[number], string> = {
  gathering: "Get-together",
  workshop: "Workshop",
  other: "Event",
};

const pieces = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** A stored time as a datetime-local input wants it, on Bangladesh's clock. */
export function toDhakaInput(iso: string): string {
  const at = Object.fromEntries(pieces.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${at.year}-${at.month}-${at.day}T${at.hour}:${at.minute}`;
}

/** What a datetime-local input sent, read as Bangladesh time (UTC+6 all year). Null when it is not a real time. */
export function fromDhakaInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const at = new Date(`${value}:00+06:00`);
  if (Number.isNaN(at.getTime())) return null;
  // Some engines roll 30 February over to March, so it must read back the same.
  return toDhakaInput(at.toISOString()) === value ? at.toISOString() : null;
}

const day = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, weekday: "short", day: "numeric", month: "short" });
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "numeric", minute: "2-digit", hour12: true });

/** "Thu 10 Dec, 6:30 pm to 8:00 pm" in Bangladesh time. */
export function eventWhen(startsAt: string, endsAt: string): string {
  const [from, to] = [new Date(startsAt), new Date(endsAt)];
  const last = day.format(from) === day.format(to) ? clock.format(to) : `${day.format(to)}, ${clock.format(to)}`;
  return `${day.format(from)}, ${clock.format(from)} to ${last}`;
}

type Audience = {
  audience: "community" | "batch" | "section";
  batch: string | null;
  section_letter: string | null;
  section_gender: string | null;
};

export function audienceLabel(event: Audience): string {
  if (event.audience === "community") return "All of CSE";
  if (event.audience === "batch" || !event.section_letter || !event.section_gender) return `Batch ${event.batch}`;
  return `Batch ${event.batch}, ${sectionLabel(event.section_letter, event.section_gender)}`;
}

export function seatsLabel(going: number, seats: number | null): string {
  if (seats === null) return going === 0 ? "Nobody going yet" : `${going} going`;
  const left = seats - going;
  return left <= 0 ? `${going} going, full` : `${going} going, ${left} ${left === 1 ? "seat" : "seats"} left`;
}
```

`lib/events/audience.ts`:

```ts
import { BATCH } from "@/lib/groups/section";

type Groups = { batch: string | null; section_letter: string | null; section_gender: string | null } | null;

/**
 * Keeps a list to the viewer's own groups. Row Level Security already does this for members, but an
 * admin can read every event, and their lists should show what is for them (as in D-052).
 * The values come from the database; they are checked again because they go into a filter string.
 */
export function audienceFilter(groups: Groups): string {
  const parts = ["audience.eq.community"];
  if (groups?.batch && BATCH.test(groups.batch)) {
    parts.push(`and(audience.eq.batch,batch.eq.${groups.batch})`);
    if (/^[A-Z]$/.test(groups.section_letter ?? "") && /^[MF]$/.test(groups.section_gender ?? "")) {
      parts.push(
        `and(audience.eq.section,batch.eq.${groups.batch},section_letter.eq.${groups.section_letter},section_gender.eq.${groups.section_gender})`,
      );
    }
  }
  return parts.join(",");
}
```

`lib/events/schemas.ts`:

```ts
import { z } from "zod";

import { isHttpsLink } from "@/lib/mentorship/time";

import { EVENT_TYPES, fromDhakaInput } from "./format";

export const AUDIENCES = ["community", "batch", "section"] as const;

const WEEK_MS = 7 * 86_400_000;

const text = (what: string, min: number, max: number) =>
  z
    .string({ error: what })
    .trim()
    .min(1, { error: what })
    .min(min, { error: `Use at least ${min} characters.` })
    .max(max, { error: `Use ${max} characters or fewer.` });

/** An optional box: a missing or empty one is undefined, so the database uses its default. */
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Use ${max} characters or fewer.` })
    .nullish()
    .transform((value) => value || undefined);

const time = (what: string) =>
  z.string({ error: what }).transform((value, ctx) => {
    const iso = fromDhakaInput(value);
    if (!iso) {
      ctx.addIssue({ code: "custom", message: what });
      return z.NEVER;
    }
    return iso;
  });

/** What may still change after approval. */
const changing = {
  startsAt: time("Choose when it starts."),
  endsAt: time("Choose when it ends."),
  place: optional(200),
  link: optional(300).refine((value) => value === undefined || isHttpsLink(value), {
    error: "Use a full address that starts with https://",
  }),
  seats: z
    .string()
    .trim()
    .nullish()
    .transform((value) => value || undefined)
    .refine((value) => value === undefined || (/^[0-9]{1,4}$/.test(value) && Number(value) >= 1 && Number(value) <= 1000), {
      error: "Use a whole number from 1 to 1000, or leave it empty.",
    })
    .transform((value) => (value === undefined ? undefined : Number(value))),
};

type Changing = { startsAt: string; endsAt: string; place?: string; link?: string; seats?: number };

function checkChanging(value: Changing, ctx: z.RefinementCtx) {
  const length = Date.parse(value.endsAt) - Date.parse(value.startsAt);
  if (length <= 0) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "It must end after it starts." });
  if (length > WEEK_MS) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "It can last 7 days at most." });
  if (!value.place && !value.link) {
    ctx.addIssue({ code: "custom", path: ["place"], message: "Give a place, an online link, or both." });
  }
}

const changedArgs = (value: Changing) => ({
  p_starts_at: value.startsAt,
  p_ends_at: value.endsAt,
  ...(value.place ? { p_place: value.place } : {}),
  ...(value.link ? { p_link: value.link } : {}),
  ...(value.seats ? { p_seats: value.seats } : {}),
});

/** A new event. The output is what the database function `create_event` takes. */
export const eventSchema = z
  .object({
    type: z.enum(EVENT_TYPES, { error: "Choose what kind of event it is." }),
    title: text("Give it a title.", 3, 120),
    description: text("Say what will happen.", 20, 3000),
    topic: optional(120),
    speaker: optional(120),
    audience: z.enum(AUDIENCES, { error: "Choose who it is for." }),
    ...changing,
  })
  .superRefine((value, ctx) => {
    checkChanging(value, ctx);
    if (value.type !== "workshop") return;
    if ((value.topic ?? "").length < 2) ctx.addIssue({ code: "custom", path: ["topic"], message: "Say what the workshop teaches." });
    if ((value.speaker ?? "").length < 2) ctx.addIssue({ code: "custom", path: ["speaker"], message: "Say who runs it." });
  })
  .transform((value) => ({
    p_type: value.type,
    p_title: value.title,
    p_description: value.description,
    p_audience: value.audience,
    ...(value.type === "workshop" ? { p_topic: value.topic, p_speaker: value.speaker } : {}),
    ...changedArgs(value),
  }));

/** A change to an approved event: the argument object of `update_event`, without the event. */
export const changeSchema = z.object(changing).superRefine(checkChanging).transform(changedArgs);
```

`lib/events/messages.ts`:

```ts
/** The database's own words (raised in the events migration) as sentences for members. */
const TEXT: Record<string, string> = {
  "not verified": "Only verified members can do this.",
  "too many events": "You already have 3 events waiting or upcoming. Cancel one, or wait until one is over.",
  "starts too soon": "It must start at least 24 hours from now, so an admin has time to check it.",
  "starts too soon to change": "The new start must be at least an hour from now.",
  "starts too late": "It can start 180 days from now at most.",
  "no batch": "Your batch is not set, so you cannot choose it. Ask an admin to add it.",
  "no section": "Your section is not confirmed yet, so you cannot choose it.",
  "seats below going": "More people than that are already going.",
  "already started": "It has already started.",
  "already over": "It is already over.",
  "already decided": "This event was already decided or withdrawn.",
  "organiser left the group": "The organiser is no longer in that group, so it cannot be approved. Reject it with a reason.",
  "give a reason": "Write a reason of at least 5 characters. The organiser will see it.",
  "your own event": "This is your own event.",
  "not for you": "This event is not open to you. It may have been cancelled.",
  "not open": "This event is not open any more.",
};

export function eventMessage(message: string | undefined, fallback: string): string {
  return (message && TEXT[message]) || fallback;
}

/** Refusals that are part of normal use and need no server log. */
export const isExpectedRefusal = (message: string | undefined) => !!message && message in TEXT;
```

`lib/events/form-state.ts`:

```ts
/** Shared by the event forms and the server actions behind them. */
export type EventField =
  | "type"
  | "title"
  | "description"
  | "topic"
  | "speaker"
  | "startsAt"
  | "endsAt"
  | "place"
  | "link"
  | "seats"
  | "audience"
  | "note";

export type EventFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<EventField, string[]>>;
  /** What the member typed, so a failed attempt does not wipe the form. */
  values?: Partial<Record<EventField, string>>;
};
```

- [ ] **Step 4: Run the checks and commit**

Run: `npx vitest run lib/events; npm run typecheck; npm run lint`
Expected: PASS.

```powershell
git checkout -b sprint-events
git add lib/events
git commit -m "Add the form rules and wording for events (D-061)"
```

---

### Task 2: Database

**Files:**
- Create: `supabase/tests/016_events.test.sql`, `supabase/migrations/20261204150000_event_kinds.sql`, `supabase/migrations/20261204150100_events.sql`
- Modify: `types/database.types.ts`, `lib/notifications/text.ts`, `app/api/cron/send-notifications/route.ts`

**Interfaces:**
- Consumes: `private.in_audience`, `private.is_admin`, `private.notify`, `private.set_updated_at`, `member_sections` (earlier migrations).
- Produces, all in `public` and for signed-in users:
  - `create_event(p_type, p_title, p_description, p_starts_at, p_ends_at, p_audience, p_topic?, p_speaker?, p_place?, p_link?, p_seats?) returns uuid`
  - `decide_event(p_event, p_approve, p_note?) returns void`
  - `update_event(p_event, p_starts_at, p_ends_at, p_place?, p_link?, p_seats?) returns void`
  - `cancel_event(p_event, p_note?) returns void`
  - `join_event(p_event) returns attendance_state`, `leave_event(p_event) returns void`
  - `event_people(p_event) returns table (user_id, full_name, state, open_profile)`
  - `my_place_in_line(p_event) returns integer` (null when not waiting)
  - readable tables `events`, `event_links`, `event_decisions`, `event_attendees`
  - `EMAILED_KINDS` from `lib/notifications/text.ts`

- [ ] **Step 1: Write the failing test**

`supabase/tests/016_events.test.sql`:

```sql
-- =============================================================================
-- IIUC Connect — pgTAP tests: events and workshops (D-061)
--
-- What this proves:
--   * Only a section's own members (and admins) can see or join its events.
--   * Nothing is visible to its audience until an admin approves it.
--   * The link is for people going; the names are for the organiser and admins.
--   * Seats, the waiting list and the limits hold, and leaving a group frees the seat.
--   * Each notification reaches the right people.
--
-- Two people taking the last seat at once needs two connections: see
-- scripts/events-last-seat.mjs. Runs inside one transaction that is rolled back.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;
create temp table _ev (k text primary key, id uuid not null);
grant all on _ev to public;

insert into _tap_out (line) select extensions.plan(81);

-- Fixtures (fictional people)
--  1 admin, 2 second admin, 3 Esha 55 EF, 4 Emon 55 EM, 5 Dina 55 DF, 6 Older 45 EF,
--  7 Wait 55 (section waiting), 8 unverified, 9, 10 and 11 more of 55 EF, 12 a graduate with no batch
create function pg_temp.uid(n int) returns uuid language sql immutable as
  $$ select ('d1600000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.act(n int) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.ev(p_k text) returns uuid language sql stable as $$ select id from _ev where k = p_k $$;
-- Person n creates an event and it is remembered as k.
create function pg_temp.make(n int, p_k text, p_audience public.audience_kind, p_seats int default null,
                             p_link text default null, p_in interval default '3 days')
returns void language plpgsql as $$
begin
  perform pg_temp.act(n);
  insert into _ev values (p_k, public.create_event(
    p_type => 'gathering', p_title => 'Event ' || p_k, p_description => 'A description that is long enough.',
    p_starts_at => now() + p_in, p_ends_at => now() + p_in + interval '2 hours',
    p_audience => p_audience, p_place => 'Central field', p_link => p_link, p_seats => p_seats));
end $$;
create function pg_temp.decide(n int, p_k text, p_yes boolean, p_note text default null) returns void language plpgsql as $$
begin
  perform pg_temp.act(n);
  perform public.decide_event(pg_temp.ev(p_k), p_yes, p_note);
end $$;
create function pg_temp.sees(n int, p_k text) returns boolean language plpgsql as $$
begin
  perform pg_temp.act(n);
  return exists (select 1 from public.events e where e.id = pg_temp.ev(p_k));
end $$;
create function pg_temp.link(n int, p_k text) returns text language plpgsql as $$
begin
  perform pg_temp.act(n);
  return (select l.url from public.event_links l where l.event_id = pg_temp.ev(p_k));
end $$;
create function pg_temp.joins(n int, p_k text) returns text language plpgsql as $$
begin
  perform pg_temp.act(n);
  return public.join_event(pg_temp.ev(p_k))::text;
end $$;
-- Read past row security: only called after "reset role".
create function pg_temp.told(p_kind public.notification_kind, p_k text) returns text language sql stable as $$
  select coalesce(string_agg(right(n.user_id::text, 2)::int::text, ',' order by n.user_id), '')
    from public.notifications n
   where n.kind = p_kind and n.link = '/events/' || pg_temp.ev(p_k)
     and n.user_id::text like 'd1600000-%' $$;
create function pg_temp.state(n int, p_k text) returns text language sql stable as $$
  select a.state::text from public.event_attendees a where a.event_id = pg_temp.ev(p_k) and a.user_id = pg_temp.uid(n) $$;

-- The organiser's change, as the person signed in.
create function pg_temp.change(n int, p_seats int, p_place text default 'Central field', p_in interval default '3 days') returns void language plpgsql as $$
begin
  perform pg_temp.act(n);
  perform public.update_event(pg_temp.ev('sec'), now() + p_in, now() + p_in + interval '2 hours', p_place, 'https://meet.example.com/sec', p_seats);
end $$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select pg_temp.uid(n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'events' || n || '@test.invalid', now()
  from generate_series(1, 12) n;
select private.transition_verification(pg_temp.uid(n),
         case when n in (1, 2, 12) then 'verified_alumni' else 'verified_student' end::public.verification_status, null, 'test', null)
  from unnest(array[1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12]) n;
update public.profiles set full_name = 'Person ' || right(id::text, 2), department = 'CSE',
       batch = case when id = pg_temp.uid(6) then '45' when id in (pg_temp.uid(1), pg_temp.uid(2)) then '30' else '55' end
 where id::text like 'd1600000-%' and id not in (pg_temp.uid(8), pg_temp.uid(12));
update public.profiles set role = 'admin' where id in (pg_temp.uid(1), pg_temp.uid(2));
insert into public.member_sections (user_id, section_letter, section_gender)
select pg_temp.uid(n), l, g
  from (values (3, 'E', 'F'), (4, 'E', 'M'), (5, 'D', 'F'), (6, 'E', 'F'), (9, 'E', 'F'), (10, 'E', 'F'), (11, 'E', 'F')) v(n, l, g);

-- -----------------------------------------------------------------------------
-- 1. Creating
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.make(3, 'sec', 'section', 1, 'https://meet.example.com/sec');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(
  (select concat_ws('/', status, audience, department, batch, section_letter, section_gender, online) from public.events where id = pg_temp.ev('sec')),
  'waiting/section/CSE/55/E/F/t', 'the audience is copied from the member''s own record and the event waits');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(8, 'x', 'community') $$, '42501', 'not verified', 'an unverified member cannot create');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(7, 'x', 'section') $$, '22023', 'no section', 'a waiting section cannot be chosen');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(12, 'x', 'batch') $$, '22023', 'no batch', 'nor a batch that is not set');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(3, 'x', 'batch', p_in => '23 hours') $$, '22023', 'starts too soon', 'a member gives 24 hours');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(3, 'x', 'batch', p_in => '181 days') $$, '22023', 'starts too late', 'at most 180 days ahead');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(3, 'x', 'batch', 0) $$, '23514', null, 'no seats is refused');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(3, 'x', 'batch', null, 'http://meet.example.com') $$, '23514', null, 'a link must use https');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.create_event('workshop', 'Git basics', 'A description that is long enough.', now() + interval '2 days',
            now() + interval '50 hours', 'community', p_place => 'Lab 1') $$, '23514', null, 'a workshop needs a topic and a speaker');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.create_event('other', 'Nowhere', 'A description that is long enough.', now() + interval '2 days',
            now() + interval '50 hours', 'community') $$, '23514', null, 'an event needs a place or a link');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.create_event('other', 'Too long', 'A description that is long enough.', now() + interval '2 days',
            now() + interval '10 days', 'community', p_place => 'Lab 1') $$, '23514', null, 'and lasts 7 days at most');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.events (type, title) values ('other', 'Direct') $$, '42501', null, 'nobody writes the table directly');
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.events set status = 'approved' $$, '42501', null, 'nor changes it');

select pg_temp.make(3, 'wait2', 'batch'), pg_temp.make(3, 'wait3', 'community');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(3, 'x', 'community') $$, '54000', 'too many events', 'a fourth event is refused');

-- -----------------------------------------------------------------------------
-- 2. Approval
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(9, 'sec'), 'a waiting event is hidden from its own section');
insert into _tap_out (line) select extensions.ok(pg_temp.sees(1, 'sec') and pg_temp.link(1, 'sec') is not null, 'an admin can read it, with the link');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.joins(9, 'sec') $$, '42501', 'not for you', 'nobody can join it yet');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.decide(3, 'sec', true) $$, '42501', 'admins only', 'the organiser cannot approve it');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.decide(1, 'wait2', false, ' no ') $$, '22023', 'give a reason', 'rejecting needs a reason');
insert into _tap_out (line) select extensions.lives_ok(
  $$ select pg_temp.decide(1, 'sec', true) $$, 'an admin approves');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.decide(2, 'sec', false, 'Changed my mind') $$, '22023', 'already decided', 'a decision is final');
select pg_temp.decide(1, 'wait2', false, 'The place is not booked.');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(
  (select reason from public.event_decisions where event_id = pg_temp.ev('wait2')), 'The place is not booked.', 'the organiser reads the reason');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(4, 'wait2'), 'a rejected event stays hidden from its audience');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.told('event_approved', 'sec'), '3', 'the organiser is told of the approval');
insert into _tap_out (line) select extensions.is(pg_temp.told('event_rejected', 'wait2'), '3', 'and of the rejection');
insert into _tap_out (line) select extensions.is(pg_temp.told('event_new', 'sec'), '9,10,11', 'only the rest of the section hears about a section event');
set local role authenticated;

-- An admin's own event is published at once.
select pg_temp.make(1, 'adm', 'community', p_in => '2 hours');
insert into _tap_out (line) select extensions.ok(pg_temp.sees(4, 'adm'), 'an admin''s own event is visible at once');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(1, 'x', 'section') $$, '22023', 'no section', 'but an admin cannot choose a section they are not in');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.told('event_new', 'adm'), '', 'an event for all of CSE is not announced to everyone');

-- Started while waiting, and an organiser who has left the section
set local role authenticated;
select pg_temp.make(9, 'late', 'community'), pg_temp.make(10, 'left', 'section');
reset role;
update public.events set starts_at = now() - interval '1 minute', ends_at = now() + interval '1 hour' where id = pg_temp.ev('late');
update public.member_sections set section_gender = 'M' where user_id = pg_temp.uid(10);
set local role authenticated;
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.decide(1, 'late', true) $$, '22023', 'already started', 'a started event cannot be approved');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.decide(1, 'left', true) $$, '22023', 'organiser left the group', 'nor one whose organiser has left the group');
reset role;
update public.member_sections set section_gender = 'F' where user_id = pg_temp.uid(10);
set local role authenticated;

-- -----------------------------------------------------------------------------
-- 3. Who sees and joins a section's event
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.ok(pg_temp.sees(9, 'sec'), 'the section sees its event');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(4, 'sec'), 'the other gender''s section does not');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(5, 'sec'), 'nor another letter');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(6, 'sec'), 'nor the same letter in another batch');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(7, 'sec'), 'nor a member whose section waits');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(8, 'adm'), 'an unverified member sees no event at all');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.joins(4, 'sec') $$, '42501', 'not for you', 'the other gender''s section cannot join');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.joins(8, 'adm') $$, '42501', 'not for you', 'nor can an unverified member');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.joins(3, 'sec') $$, '22023', 'your own event', 'the organiser does not take a seat');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select count(*) from public.events $$, '42501', null, 'a signed-out visitor cannot read events');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.join_event(pg_temp.ev('adm')) $$, '42501', null, 'nor join one');
set local role authenticated;

-- -----------------------------------------------------------------------------
-- 4. Seats, the waiting list, the link and the names
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.is(pg_temp.joins(9, 'sec'), 'going', 'the first takes the only seat');
insert into _tap_out (line) select extensions.is(pg_temp.joins(9, 'sec'), 'going', 'asking twice changes nothing');
insert into _tap_out (line) select extensions.is(pg_temp.joins(10, 'sec'), 'waiting', 'the next one waits');
insert into _tap_out (line) select extensions.is(pg_temp.joins(11, 'sec'), 'waiting', 'and the next');
select pg_temp.act(11);
insert into _tap_out (line) select extensions.is(public.my_place_in_line(pg_temp.ev('sec')), 2, 'a waiting member knows their place');
select pg_temp.act(9);
insert into _tap_out (line) select extensions.ok(public.my_place_in_line(pg_temp.ev('sec')) is null, 'someone going has none');
insert into _tap_out (line) select extensions.is(
  (select going_count from public.events where id = pg_temp.ev('sec')), 1, 'the event counts who is going');
insert into _tap_out (line) select extensions.is(pg_temp.link(9, 'sec'), 'https://meet.example.com/sec', 'someone going reads the link');
insert into _tap_out (line) select extensions.ok(pg_temp.link(10, 'sec') is null, 'someone waiting does not');
insert into _tap_out (line) select extensions.is(pg_temp.link(3, 'sec'), 'https://meet.example.com/sec', 'the organiser does');
select pg_temp.act(9);
insert into _tap_out (line) select extensions.is(
  (select array_agg(user_id) from public.event_attendees), array[pg_temp.uid(9)], 'a member reads only their own place');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.event_people(pg_temp.ev('sec')) $$, '42501', null, 'and not the names');
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.event_attendees set state = 'going' $$, '42501', null, 'nobody moves themselves up');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(
  (select string_agg(full_name || ' ' || state, ', ') from public.event_people(pg_temp.ev('sec'))),
  'Person 09 going, Person 10 waiting, Person 11 waiting', 'the organiser reads the names in order');

select pg_temp.act(9);
select public.leave_event(pg_temp.ev('sec'));
insert into _tap_out (line) select extensions.ok(pg_temp.link(9, 'sec') is null, 'someone who left no longer reads the link');
reset role;
insert into _tap_out (line) select extensions.is(
  pg_temp.state(10, 'sec') || '/' || pg_temp.state(11, 'sec'), 'going/waiting', 'the first in line moves up');
insert into _tap_out (line) select extensions.is(pg_temp.told('event_place_free', 'sec'), '10', 'and only they are told');
set local role authenticated;

-- -----------------------------------------------------------------------------
-- 5. Changing an approved event
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.change(9, 5) $$, '42501', 'not for you', 'only the organiser changes it');
select pg_temp.change(3, 2);
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.state(11, 'sec'), 'going', 'more seats move the line up');
insert into _tap_out (line) select extensions.is(pg_temp.told('event_changed', 'sec'), '', 'more seats alone is not news');
set local role authenticated;
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.change(3, 1) $$, '22023', 'seats below going', 'seats cannot go below those going');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.change(3, 2, p_in => '30 minutes') $$, '22023', 'starts too soon to change', 'a new start gives an hour');
select pg_temp.joins(9, 'sec');
select pg_temp.change(3, 2, 'Auditorium');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.told('event_changed', 'sec'), '9,10,11', 'a new place is told to those going and waiting');
set local role authenticated;

-- -----------------------------------------------------------------------------
-- 6. Leaving the group
-- -----------------------------------------------------------------------------
reset role;
update public.member_sections set section_gender = 'M' where user_id = pg_temp.uid(10);
insert into _tap_out (line) select extensions.ok(
  pg_temp.state(10, 'sec') is null and pg_temp.state(9, 'sec') = 'going', 'a corrected section frees the seat for the next in line');
select private.transition_verification(pg_temp.uid(11), 'email_verified', null, 'test', null);
insert into _tap_out (line) select extensions.ok(pg_temp.state(11, 'sec') is null, 'so does a withdrawn verification');
insert into _tap_out (line) select extensions.is(
  (select going_count from public.events where id = pg_temp.ev('sec')), 1, 'and the count follows');
update public.member_sections set section_gender = 'M' where user_id = pg_temp.uid(3);
set local role authenticated;
insert into _tap_out (line) select extensions.ok(pg_temp.link(3, 'sec') is null, 'an organiser who left no longer reads the link');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.event_people(pg_temp.ev('sec')) $$, '42501', null, 'nor the names');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.cancel_event(pg_temp.ev('sec')) $$, '42501', 'not for you', 'nor cancels it');

-- -----------------------------------------------------------------------------
-- 7. Cancelling
-- -----------------------------------------------------------------------------
select pg_temp.act(1);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.cancel_event(pg_temp.ev('sec')) $$, '22023', 'give a reason', 'an admin gives a reason to cancel');
select public.cancel_event(pg_temp.ev('sec'), 'The organiser has left.');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.cancel_event(pg_temp.ev('sec'), 'Once more please') $$, '22023', 'not open', 'cancelling is final');
insert into _tap_out (line) select extensions.ok(pg_temp.sees(9, 'sec') and not pg_temp.sees(4, 'sec'), 'its section still sees that it is cancelled, others nothing');
select pg_temp.act(9);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.event_decisions), 0, 'but not the admin''s reason');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.told('event_cancelled', 'sec'), '3,9', 'those going and the organiser are told');

-- -----------------------------------------------------------------------------
-- 8. The scheduled jobs
-- -----------------------------------------------------------------------------
select private.expire_events(), private.expire_events();
insert into _tap_out (line) select extensions.is(
  (select status::text from public.events where id = pg_temp.ev('late')) || '/' || pg_temp.told('event_expired', 'late'),
  'expired/9', 'a waiting event expires at its start and its organiser is told once');
set local role authenticated;
select pg_temp.joins(4, 'adm');
reset role;
select private.remind_events(), private.remind_events();
insert into _tap_out (line) select extensions.is(pg_temp.told('event_reminder', 'adm'), '1,4', 'those going and the organiser are reminded once');

-- -----------------------------------------------------------------------------
-- 9. The log, and deleted accounts
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.event_decisions set reason = 'Something else' $$, '42501', null, 'the log cannot be edited');
insert into _tap_out (line) select extensions.lives_ok(
  $$ delete from auth.users where id = pg_temp.uid(1) $$, 'an admin who decided and organised can be deleted');
insert into _tap_out (line) select extensions.is(
  (select status::text from public.events where id = pg_temp.ev('adm')) || '/' || pg_temp.told('event_cancelled', 'adm'),
  'cancelled/4', 'their upcoming event is cancelled and those going are told');

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
```

- [ ] **Step 2: Push it alone and see it fail**

Count the assertions and set `plan()` to the real number: `Select-String -Path supabase/tests/016_events.test.sql -Pattern "select extensions\.(is|ok|throws_ok|lives_ok)\(" | Measure-Object`. Push; CI's database job must fail in 016 and nowhere else.

- [ ] **Step 3: Write the migrations**

`supabase/migrations/20261204150000_event_kinds.sql`:

```sql
-- =============================================================================
-- IIUC Connect — notification kinds for events (D-061)
-- On their own: a new enum value cannot be used in the transaction that adds it.
-- =============================================================================
alter type public.notification_kind add value 'event_approved';
alter type public.notification_kind add value 'event_rejected';
alter type public.notification_kind add value 'event_expired';
alter type public.notification_kind add value 'event_changed';
alter type public.notification_kind add value 'event_cancelled';
alter type public.notification_kind add value 'event_place_free';
alter type public.notification_kind add value 'event_reminder';
alter type public.notification_kind add value 'event_new';
```

`supabase/migrations/20261204150100_events.sql`:

```sql
-- =============================================================================
-- IIUC Connect — events and workshops (D-061)
--
-- Any verified member creates an event for all of CSE, their batch or their
-- section; an admin approves it before its audience sees it. Members only read
-- these tables: every change goes through a function that checks its caller and
-- locks the event first, so the limits, the last seat and the waiting list are
-- decided in one place. Error messages are read by lib/events/messages.ts.
-- =============================================================================
create type public.event_type as enum ('gathering', 'workshop', 'other');
create type public.event_status as enum ('waiting', 'approved', 'rejected', 'expired', 'cancelled');
create type public.attendance_state as enum ('going', 'waiting');

-- -----------------------------------------------------------------------------
-- 1. Tables
-- -----------------------------------------------------------------------------
create table public.events (
  id             uuid primary key default gen_random_uuid(),
  organiser_id   uuid references public.profiles (id) on delete set null,
  type           public.event_type not null,
  title          text not null check (char_length(btrim(title)) between 3 and 120),
  description    text not null check (char_length(btrim(description)) between 20 and 3000),
  topic          text check (char_length(btrim(topic)) between 2 and 120),
  speaker        text check (char_length(btrim(speaker)) between 2 and 120),
  starts_at      timestamptz not null,
  ends_at        timestamptz not null,
  place          text check (char_length(btrim(place)) between 1 and 200),
  online         boolean not null,
  seats          integer check (seats between 1 and 1000),
  audience       public.audience_kind not null,
  department     text,
  batch          text,
  section_letter text,
  section_gender text,
  status         public.event_status not null default 'waiting',
  going_count    integer not null default 0,
  approved_at    timestamptz,
  reminded_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint events_workshop_details check ((type = 'workshop') = (topic is not null and speaker is not null)
                                            and (type = 'workshop' or (topic is null and speaker is null))),
  constraint events_length check (ends_at > starts_at and ends_at <= starts_at + interval '7 days'),
  constraint events_somewhere check (place is not null or online),
  constraint events_count check (going_count >= 0 and (seats is null or going_count <= seats)),
  constraint events_audience_values check (
    case audience
      when 'community' then department is null and batch is null and section_letter is null and section_gender is null
      when 'batch' then department is not null and batch is not null and section_letter is null and section_gender is null
      when 'section' then department is not null and batch is not null and section_letter is not null and section_gender is not null
    end)
);
comment on table public.events is
  'Written only by the event functions. The audience is copied from the organiser, never typed.';
create index events_organiser_idx on public.events (organiser_id);
create index events_upcoming_idx on public.events (status, starts_at);

-- Apart from events because row security cannot hide one column.
create table public.event_links (
  event_id uuid primary key references public.events (id) on delete cascade,
  url      text not null check (char_length(url) <= 300 and url ~* '^https://[^[:space:]]+$')
);

create table public.event_decisions (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events (id) on delete cascade,
  actor_id   uuid references public.profiles (id) on delete set null,
  action     text not null check (action in ('approved', 'rejected', 'cancelled')),
  reason     text check (char_length(reason) <= 500),
  created_at timestamptz not null default now()
);
create index event_decisions_event_idx on public.event_decisions (event_id);
create index event_decisions_actor_idx on public.event_decisions (actor_id);

create table public.event_attendees (
  event_id  uuid not null references public.events (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  state     public.attendance_state not null,
  joined_at timestamptz not null default clock_timestamp(),
  primary key (event_id, user_id)
);
create index event_attendees_user_idx on public.event_attendees (user_id);
create index event_attendees_line_idx on public.event_attendees (event_id, joined_at, user_id) where state = 'waiting';

create trigger events_set_updated_at
  before update on public.events
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. The audience rule, for anyone and not only the caller
-- -----------------------------------------------------------------------------
create function private.member_in_audience(
  p_user uuid, p_kind public.audience_kind, p_department text, p_batch text, p_section_letter text, p_section_gender text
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
     where p.id = p_user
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

create or replace function private.in_audience(
  p_kind public.audience_kind, p_department text, p_batch text, p_section_letter text, p_section_gender text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.member_in_audience((select auth.uid()), p_kind, p_department, p_batch, p_section_letter, p_section_gender);
$$;

-- Is this person (still) in the event's audience?
create function private.in_event_audience(p_user uuid, e public.events)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.member_in_audience(p_user, e.audience, e.department, e.batch, e.section_letter, e.section_gender);
$$;

-- -----------------------------------------------------------------------------
-- 3. Seats
-- -----------------------------------------------------------------------------
-- Moves the waiting list up while there are free seats. The event row is locked.
create function private.fill_seats(p_event uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_next uuid;
begin
  select * into e from public.events where id = p_event for update;
  if not found or e.status <> 'approved' or e.starts_at <= now() then
    return;
  end if;
  while e.seats is null or e.going_count < e.seats loop
    select a.user_id into v_next
      from public.event_attendees a
     where a.event_id = p_event and a.state = 'waiting'
     order by a.joined_at, a.user_id
     limit 1;
    exit when not found;
    update public.event_attendees set state = 'going' where event_id = p_event and user_id = v_next;
    e.going_count := e.going_count + 1;
    perform private.notify(v_next, 'event_place_free', '/events/' || p_event);
  end loop;
  update public.events set going_count = e.going_count
   where id = p_event and going_count <> e.going_count;
end;
$$;

-- Leaving, a deleted account and leaving the group all end here.
create function private.event_attendees_after_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.state = 'going' then
    update public.events set going_count = going_count - 1 where id = old.event_id;
    perform private.fill_seats(old.event_id);
  end if;
  return null;
end;
$$;
create trigger event_attendees_after_delete
  after delete on public.event_attendees
  for each row execute function private.event_attendees_after_delete();

-- Someone whose batch, section or verification changed keeps no seat in an
-- upcoming event they may no longer see.
create function private.drop_lost_seats(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.event_attendees a
   using public.events e
   where a.user_id = p_user and e.id = a.event_id and e.ends_at > now()
     and not private.in_event_audience(p_user, e);
$$;

create function private.profiles_after_group_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.drop_lost_seats(new.id);
  return null;
end;
$$;
create trigger profiles_after_group_change
  after update of verification_status, department, batch on public.profiles
  for each row
  when ((old.verification_status, old.department, old.batch) is distinct from (new.verification_status, new.department, new.batch))
  execute function private.profiles_after_group_change();

create function private.member_sections_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.drop_lost_seats(old.user_id);
  return null;
end;
$$;
create trigger member_sections_after_change
  after update or delete on public.member_sections
  for each row execute function private.member_sections_after_change();

-- -----------------------------------------------------------------------------
-- 4. What follows from a change of status
-- -----------------------------------------------------------------------------
-- A deleted organiser's events are cancelled (the foreign key clears the column).
create function private.events_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.organiser_id is not null and new.organiser_id is null
     and new.status in ('waiting', 'approved') and new.ends_at > now() then
    new.status := 'cancelled';
  end if;
  return new;
end;
$$;
create trigger events_before_update
  before update on public.events
  for each row execute function private.events_before_update();

create function private.events_after_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = old.status then
    return null;
  end if;
  if new.status = 'cancelled' and old.status = 'approved' then
    perform private.notify(a.user_id, 'event_cancelled', '/events/' || new.id)
       from public.event_attendees a where a.event_id = new.id;
  elsif new.status = 'expired' then
    perform private.notify(new.organiser_id, 'event_expired', '/events/' || new.id);
  end if;
  return null;
end;
$$;
create trigger events_after_update
  after update of status, organiser_id on public.events
  for each row execute function private.events_after_update();

-- The log is append-only. It goes only when its event does.
create function private.event_decisions_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.events e where e.id = old.event_id) then
    return old;
  end if;
  -- The only permitted UPDATE is a foreign key clearing a deleted account.
  if tg_op = 'UPDATE' and new.actor_id is null
     and to_jsonb(new) - 'actor_id' = to_jsonb(old) - 'actor_id' then
    return new;
  end if;
  raise exception 'event_decisions is append-only' using errcode = '42501';
end;
$$;
create trigger event_decisions_no_update_delete
  before update or delete on public.event_decisions
  for each row execute function private.event_decisions_guard();
create trigger event_decisions_no_truncate
  before truncate on public.event_decisions
  for each statement execute function private.event_decisions_guard();

-- A batch or section hears about its new event. All of CSE sees it on Home.
create function private.announce_event(e public.events)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, link)
  select p.id, 'event_new', '/events/' || e.id
    from public.profiles p
   where e.audience in ('batch', 'section')
     and p.batch = e.batch
     and p.id is distinct from e.organiser_id
     and private.in_event_audience(p.id, e);
$$;

-- -----------------------------------------------------------------------------
-- 5. What members and admins can do
-- -----------------------------------------------------------------------------
create function public.create_event(
  p_type public.event_type, p_title text, p_description text,
  p_starts_at timestamptz, p_ends_at timestamptz, p_audience public.audience_kind,
  p_topic text default null, p_speaker text default null,
  p_place text default null, p_link text default null, p_seats integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  v_admin boolean := private.is_admin();
  v_letter text;
  v_gender text;
  e public.events%rowtype;
begin
  -- The lock makes two requests at once count each other for the limit.
  select * into me from public.profiles where id = (select auth.uid()) for update;
  if not found or not private.is_verified() then
    raise exception 'not verified' using errcode = '42501';
  end if;
  if not v_admin and (select count(*) from public.events x
                       where x.organiser_id = me.id and x.status in ('waiting', 'approved') and x.ends_at > now()) >= 3 then
    raise exception 'too many events' using errcode = '54000';
  end if;
  if p_starts_at < now() + case when v_admin then interval '1 hour' else interval '24 hours' end then
    raise exception 'starts too soon' using errcode = '22023';
  end if;
  if p_starts_at > now() + interval '180 days' then
    raise exception 'starts too late' using errcode = '22023';
  end if;
  if p_audience in ('batch', 'section') and (me.batch is null or me.department is null) then
    raise exception 'no batch' using errcode = '22023';
  end if;
  if p_audience = 'section' then
    select ms.section_letter, ms.section_gender into v_letter, v_gender
      from public.member_sections ms where ms.user_id = me.id;
    if not found then
      raise exception 'no section' using errcode = '22023';
    end if;
  end if;

  insert into public.events (
    organiser_id, type, title, description, topic, speaker, starts_at, ends_at, place, online, seats,
    audience, department, batch, section_letter, section_gender, status, approved_at)
  values (
    me.id, p_type, btrim(p_title), btrim(p_description), nullif(btrim(p_topic), ''), nullif(btrim(p_speaker), ''),
    p_starts_at, p_ends_at, nullif(btrim(p_place), ''), p_link is not null, p_seats, p_audience,
    case when p_audience <> 'community' then me.department end,
    case when p_audience <> 'community' then me.batch end,
    v_letter, v_gender,
    case when v_admin then 'approved' else 'waiting' end::public.event_status,
    case when v_admin then now() end)
  returning * into e;
  if p_link is not null then
    insert into public.event_links (event_id, url) values (e.id, p_link);
  end if;
  if v_admin then
    insert into public.event_decisions (event_id, actor_id, action) values (e.id, me.id, 'approved');
    perform private.announce_event(e);
  end if;
  return e.id;
end;
$$;

create function public.decide_event(p_event uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_note text := btrim(coalesce(p_note, ''));
begin
  if not private.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  select * into e from public.events where id = p_event for update;
  if not found or e.status <> 'waiting' then
    raise exception 'already decided' using errcode = '22023';
  end if;

  if p_approve then
    if e.starts_at <= now() then
      raise exception 'already started' using errcode = '22023';
    end if;
    if not private.in_event_audience(e.organiser_id, e) then
      raise exception 'organiser left the group' using errcode = '22023';
    end if;
    update public.events set status = 'approved', approved_at = now() where id = p_event returning * into e;
    insert into public.event_decisions (event_id, actor_id, action) values (p_event, (select auth.uid()), 'approved');
    perform private.notify(e.organiser_id, 'event_approved', '/events/' || p_event);
    perform private.announce_event(e);
  else
    if char_length(v_note) not between 5 and 500 then
      raise exception 'give a reason' using errcode = '22023';
    end if;
    update public.events set status = 'rejected' where id = p_event;
    insert into public.event_decisions (event_id, actor_id, action, reason)
    values (p_event, (select auth.uid()), 'rejected', v_note);
    perform private.notify(e.organiser_id, 'event_rejected', '/events/' || p_event);
  end if;
end;
$$;

-- Title, text, type and audience are not here on purpose: they are what the admin approved.
create function public.update_event(
  p_event uuid, p_starts_at timestamptz, p_ends_at timestamptz,
  p_place text default null, p_link text default null, p_seats integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_place text := nullif(btrim(p_place), '');
  v_old_link text;
begin
  select * into e from public.events where id = p_event for update;
  if not found or e.organiser_id is distinct from (select auth.uid())
     or not private.in_event_audience(e.organiser_id, e) then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if e.status <> 'approved' then
    raise exception 'not open' using errcode = '22023';
  end if;
  if e.starts_at <= now() then
    raise exception 'already started' using errcode = '22023';
  end if;
  if p_starts_at is distinct from e.starts_at and p_starts_at < now() + interval '1 hour' then
    raise exception 'starts too soon to change' using errcode = '22023';
  end if;
  if p_starts_at > now() + interval '180 days' then
    raise exception 'starts too late' using errcode = '22023';
  end if;
  if p_seats < e.going_count then
    raise exception 'seats below going' using errcode = '22023';
  end if;

  select l.url into v_old_link from public.event_links l where l.event_id = p_event;
  update public.events
     set starts_at = p_starts_at, ends_at = p_ends_at, place = v_place, online = p_link is not null, seats = p_seats,
         reminded_at = case when p_starts_at is distinct from starts_at and p_starts_at > now() + interval '24 hours'
                            then null else reminded_at end
   where id = p_event;
  if p_link is null then
    delete from public.event_links where event_id = p_event;
  else
    insert into public.event_links (event_id, url) values (p_event, p_link)
    on conflict (event_id) do update set url = excluded.url;
  end if;

  -- Told before the line moves up, so someone who gets a seat now is not told twice.
  if (p_starts_at, p_ends_at, v_place, p_link) is distinct from (e.starts_at, e.ends_at, e.place, v_old_link) then
    perform private.notify(a.user_id, 'event_changed', '/events/' || p_event)
       from public.event_attendees a where a.event_id = p_event;
  end if;
  perform private.fill_seats(p_event);
end;
$$;

create function public.cancel_event(p_event uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_me uuid := (select auth.uid());
  v_own boolean;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into e from public.events where id = p_event for update;
  v_own := found and e.organiser_id = v_me
           and (e.status = 'waiting' or private.in_event_audience(v_me, e));
  if not coalesce(v_own, false) and not private.is_admin() then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if e.id is null or not (e.status = 'approved' or (e.status = 'waiting' and v_own)) then
    raise exception 'not open' using errcode = '22023';
  end if;
  if e.ends_at <= now() then
    raise exception 'already over' using errcode = '22023';
  end if;
  if not coalesce(v_own, false) and char_length(coalesce(v_note, '')) not between 5 and 500 then
    raise exception 'give a reason' using errcode = '22023';
  end if;

  update public.events set status = 'cancelled' where id = p_event;
  insert into public.event_decisions (event_id, actor_id, action, reason)
  values (p_event, v_me, 'cancelled', case when not coalesce(v_own, false) then v_note end);
  if not coalesce(v_own, false) then
    perform private.notify(e.organiser_id, 'event_cancelled', '/events/' || p_event);
  end if;
end;
$$;

create function public.join_event(p_event uuid)
returns public.attendance_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_me uuid := (select auth.uid());
  v_state public.attendance_state;
begin
  -- The lock decides who gets the last seat.
  select * into e from public.events where id = p_event for update;
  if not found or e.status <> 'approved' or not private.in_event_audience(v_me, e) then
    raise exception 'not for you' using errcode = '42501';
  end if;
  if e.organiser_id = v_me then
    raise exception 'your own event' using errcode = '22023';
  end if;
  if e.starts_at <= now() then
    raise exception 'already started' using errcode = '22023';
  end if;
  select a.state into v_state from public.event_attendees a where a.event_id = p_event and a.user_id = v_me;
  if found then
    return v_state;
  end if;

  v_state := case when e.seats is null or e.going_count < e.seats then 'going' else 'waiting' end;
  insert into public.event_attendees (event_id, user_id, state) values (p_event, v_me, v_state);
  if v_state = 'going' then
    update public.events set going_count = going_count + 1 where id = p_event;
  end if;
  return v_state;
end;
$$;

create function public.leave_event(p_event uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_starts timestamptz;
begin
  if not exists (select 1 from public.event_attendees a where a.event_id = p_event and a.user_id = v_me) then
    return;
  end if;
  select e.starts_at into v_starts from public.events e where e.id = p_event for update;
  if v_starts <= now() then
    raise exception 'already started' using errcode = '22023';
  end if;
  delete from public.event_attendees where event_id = p_event and user_id = v_me;
end;
$$;

-- The names, for the organiser and admins, also of members whose profile is private.
create function public.event_people(p_event uuid)
returns table (user_id uuid, full_name text, state public.attendance_state, open_profile boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
begin
  select * into e from public.events where id = p_event;
  if not found or not (private.is_admin()
       or (e.organiser_id = (select auth.uid()) and private.in_event_audience(e.organiser_id, e))) then
    raise exception 'not for you' using errcode = '42501';
  end if;
  return query
    select a.user_id, p.full_name, a.state, p.visibility <> 'private'
      from public.event_attendees a
      join public.profiles p on p.id = a.user_id
     where a.event_id = p_event
     order by a.state, a.joined_at, a.user_id;
end;
$$;

-- The caller's number in the waiting list; null when they are not in it.
create function public.my_place_in_line(p_event uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*)::int from public.event_attendees a
           where a.event_id = p_event and a.state = 'waiting'
             and (a.joined_at, a.user_id) <= (mine.joined_at, mine.user_id))
    from public.event_attendees mine
   where mine.event_id = p_event and mine.user_id = (select auth.uid()) and mine.state = 'waiting';
$$;

-- -----------------------------------------------------------------------------
-- 6. Scheduled jobs
-- -----------------------------------------------------------------------------
create function private.expire_events()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  update public.events set status = 'expired' where status = 'waiting' and starts_at <= now();
  get diagnostics n = row_count;
  return n;
end;
$$;

create function private.remind_events()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  e record;
  n integer := 0;
begin
  for e in
    update public.events set reminded_at = now()
     where status = 'approved' and reminded_at is null
       and starts_at > now() and starts_at <= now() + interval '24 hours'
    returning id, organiser_id
  loop
    perform private.notify(a.user_id, 'event_reminder', '/events/' || e.id)
       from public.event_attendees a where a.event_id = e.id and a.state = 'going';
    perform private.notify(e.organiser_id, 'event_reminder', '/events/' || e.id);
    n := n + 1;
  end loop;
  return n;
end;
$$;

select cron.schedule('expire-events', '*/15 * * * *', 'select private.expire_events()');
select cron.schedule('remind-events', '5 * * * *', 'select private.remind_events()');

-- -----------------------------------------------------------------------------
-- 7. Privileges and row security
-- -----------------------------------------------------------------------------
revoke all on public.events, public.event_links, public.event_decisions, public.event_attendees from anon, authenticated;
grant select on public.events, public.event_links, public.event_decisions, public.event_attendees to authenticated;

alter table public.events          enable row level security;
alter table public.event_links     enable row level security;
alter table public.event_decisions enable row level security;
alter table public.event_attendees enable row level security;

-- approved_at keeps an event cancelled before approval hidden.
create policy events_select on public.events for select to authenticated
  using (
    organiser_id = (select auth.uid())
    or (select private.is_admin())
    or (status in ('approved', 'cancelled') and approved_at is not null
        and private.in_audience(audience, department, batch, section_letter, section_gender))
  );

-- The inner reads of events go through the policy above.
create policy event_links_select on public.event_links for select to authenticated
  using (
    (select private.is_admin())
    or exists (
      select 1 from public.events e
       where e.id = event_links.event_id
         and private.in_audience(e.audience, e.department, e.batch, e.section_letter, e.section_gender)
         and (e.organiser_id = (select auth.uid())
              or (e.status = 'approved'
                  and exists (select 1 from public.event_attendees a
                               where a.event_id = e.id and a.user_id = (select auth.uid()) and a.state = 'going'))))
  );

create policy event_decisions_select on public.event_decisions for select to authenticated
  using (
    (select private.is_admin())
    or exists (select 1 from public.events e
                where e.id = event_decisions.event_id and e.organiser_id = (select auth.uid()))
  );

create policy event_attendees_select on public.event_attendees for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on function private.member_in_audience(uuid, public.audience_kind, text, text, text, text) from public;
revoke all on function private.in_event_audience(uuid, public.events) from public;
revoke all on function private.fill_seats(uuid) from public;
revoke all on function private.event_attendees_after_delete() from public;
revoke all on function private.drop_lost_seats(uuid) from public;
revoke all on function private.profiles_after_group_change() from public;
revoke all on function private.member_sections_after_change() from public;
revoke all on function private.events_before_update() from public;
revoke all on function private.events_after_update() from public;
revoke all on function private.event_decisions_guard() from public;
revoke all on function private.announce_event(public.events) from public;
revoke all on function private.expire_events() from public;
revoke all on function private.remind_events() from public;

revoke all on function public.create_event(public.event_type, text, text, timestamptz, timestamptz, public.audience_kind, text, text, text, text, integer) from public, anon;
revoke all on function public.decide_event(uuid, boolean, text) from public, anon;
revoke all on function public.update_event(uuid, timestamptz, timestamptz, text, text, integer) from public, anon;
revoke all on function public.cancel_event(uuid, text) from public, anon;
revoke all on function public.join_event(uuid) from public, anon;
revoke all on function public.leave_event(uuid) from public, anon;
revoke all on function public.event_people(uuid) from public, anon;
revoke all on function public.my_place_in_line(uuid) from public, anon;
grant execute on function public.create_event(public.event_type, text, text, timestamptz, timestamptz, public.audience_kind, text, text, text, text, integer) to authenticated;
grant execute on function public.decide_event(uuid, boolean, text) to authenticated;
grant execute on function public.update_event(uuid, timestamptz, timestamptz, text, text, integer) to authenticated;
grant execute on function public.cancel_event(uuid, text) to authenticated;
grant execute on function public.join_event(uuid) to authenticated;
grant execute on function public.leave_event(uuid) to authenticated;
grant execute on function public.event_people(uuid) to authenticated;
grant execute on function public.my_place_in_line(uuid) to authenticated;
```

- [ ] **Step 4: Push and see CI pass**

Expected: 15 pgTAP files, all passing; 014 and 007 unchanged.

- [ ] **Step 5: Apply to the hosted database**

Both are additive: the live site has no events screens and shows "Something changed." for a kind it does not know. Apply `event_kinds`, then `events`, with `apply_migration`. Then run the security advisor. Expected new warnings: the eight functions above, each "signed-in users can execute", and nothing else.

- [ ] **Step 6: Types, sentences and the email job**

Update `types/database.types.ts` from `generate_typescript_types`.

In `lib/notifications/text.ts`, add to `TEXT`:

```ts
  event_approved: "Your event was approved.",
  event_rejected: "Your event was not approved. Open it to read why.",
  event_expired: "Your event's start time passed before an admin could check it.",
  event_changed: "An event you joined has a new time or place.",
  event_cancelled: "An event was cancelled.",
  event_place_free: "A seat opened up. You are going to an event.",
  event_reminder: "An event you are part of starts within a day.",
  event_new: "There is a new event for your batch or section.",
```

and at the end of the file:

```ts
/** Never emailed: one batch could use the whole daily limit, and a daily job is too slow for a reminder (D-061). */
const IN_APP_ONLY: readonly Kind[] = ["event_new", "event_reminder"];

export const EMAILED_KINDS = (Object.keys(TEXT) as Kind[]).filter((kind) => !IN_APP_ONLY.includes(kind));
```

Add to `lib/notifications/text.test.ts` (import `EMAILED_KINDS` too):

```ts
describe("EMAILED_KINDS", () => {
  it("leaves out the two that stay in the app", () => {
    expect(EMAILED_KINDS).not.toContain("event_new");
    expect(EMAILED_KINDS).not.toContain("event_reminder");
    expect(EMAILED_KINDS).toHaveLength(Constants.public.Enums.notification_kind.length - 2);
  });
});
```

In `app/api/cron/send-notifications/route.ts`: delete `NOTIFICATION_TEXT` and its comment, import `EMAILED_KINDS, notificationText` from `@/lib/notifications/text`, add `.in("kind", EMAILED_KINDS)` after `.is("emailed_at", null)`, and use `const body = notificationText(row.kind);`.

In `app/(app)/notifications/page.tsx` change the description to "What changed on your sessions, jobs and events. All times are Bangladesh time."

Run: `npm run typecheck; npm run lint; npm test`
Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add supabase types lib app
git commit -m "Add events, the waiting list and their rules to the database (D-061)"
```

- [ ] **Step 8: Two people and one last seat**

`scripts/events-last-seat.mjs`:

```js
// Two members ask for the last seat at the same moment, 20 times (D-061). pgTAP has one connection
// and cannot show this. Needs an approved event with exactly one seat, open to both members:
//
//   EVENT_ID=... FORMS_PASSWORD=... node scripts/events-last-seat.mjs
//
// Uses tmp-forms-1 and tmp-forms-2 (D-059); neither may be the organiser.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const event = { p_event: process.env.EVENT_ID };
const people = await Promise.all(
  [1, 2].map(async (n) => {
    const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false },
    });
    const { error } = await client.auth.signInWithPassword({
      email: `tmp-forms-${n}@example.com`,
      password: process.env.FORMS_PASSWORD,
    });
    if (error) throw new Error(error.message);
    return client;
  }),
);
const ok = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

let wrong = 0;
const firsts = [0, 0];
for (let round = 1; round <= 20; round++) {
  const got = (await Promise.all(people.map((c) => c.rpc("join_event", event)))).map(ok);
  const going = got.filter((state) => state === "going").length;
  const row = ok(await people[0].from("events").select("going_count").eq("id", event.p_event).single());
  if (going !== 1 || row.going_count !== 1) {
    wrong++;
    console.log(`round ${round}: ${got.join(", ")}, counted ${row.going_count}`);
  }
  firsts[got.indexOf("going")]++;
  // The one waiting leaves first, so nobody is moved up between rounds.
  const waiting = got.indexOf("waiting");
  for (const i of waiting === 0 ? [0, 1] : [1, 0]) ok(await people[i].rpc("leave_event", event));
}
console.log(`20 rounds, ${wrong} wrong. First in: member 1 ${firsts[0]} times, member 2 ${firsts[1]} times.`);
process.exit(wrong ? 1 : 0);
```

It is run in Task 6, when the browser script's accounts are set up.

---

### Task 3: The events pages

**Files:**
- Create: `app/(app)/events/event-card.tsx`, `app/(app)/events/page.tsx`, `app/(app)/events/actions.ts`, `app/(app)/events/forms.tsx`, `app/(app)/events/new/page.tsx`, `app/(app)/events/[id]/page.tsx`

**Interfaces:**
- Consumes: everything Task 1 and Task 2 produce.
- Produces: `EventCard`, `EVENT_COLUMNS`, `EventRow` (used by Home and Mentoring in Task 5); actions `createEvent`, `changeEvent`, `cancelEvent`, `joinEvent`, `leaveEvent`.

- [ ] **Step 1: The card**

`app/(app)/events/event-card.tsx`:

```tsx
import Link from "next/link";

import { Badge, type Tone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { EVENT_TYPE_LABEL, audienceLabel, eventWhen, seatsLabel } from "@/lib/events/format";
import type { Enums, Tables } from "@/types/database.types";

export const EVENT_COLUMNS =
  "id, type, title, topic, speaker, starts_at, ends_at, place, online, seats, audience, batch, section_letter, section_gender, status, going_count";

export type EventRow = Pick<
  Tables<"events">,
  | "id" | "type" | "title" | "topic" | "speaker" | "starts_at" | "ends_at" | "place" | "online" | "seats"
  | "audience" | "batch" | "section_letter" | "section_gender" | "status" | "going_count"
>;

export const EVENT_STATUS: Record<Enums<"event_status">, { text: string; tone: Tone }> = {
  waiting: { text: "Waiting for approval", tone: "warn" },
  approved: { text: "Approved", tone: "brand" },
  rejected: { text: "Not approved", tone: "danger" },
  expired: { text: "Not checked in time", tone: "neutral" },
  cancelled: { text: "Cancelled", tone: "danger" },
};

export const whereLabel = (event: { place: string | null; online: boolean }) =>
  [event.place, event.online ? "Online" : null].filter(Boolean).join(", and ");

/** One event in a list. The whole card is the link. */
export function EventCard({ event, mine }: { event: EventRow; mine?: Enums<"attendance_state"> }) {
  return (
    <Card as="li" interactive className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="ink">{EVENT_TYPE_LABEL[event.type]}</Badge>
        <Badge>{audienceLabel(event)}</Badge>
        {event.status !== "approved" ? (
          <Badge tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].text}</Badge>
        ) : mine ? (
          <Badge tone={mine === "going" ? "brand" : "warn"} icon={mine === "going" ? "check" : "clock"}>
            {mine === "going" ? "Going" : "Waiting list"}
          </Badge>
        ) : null}
      </div>
      <h3 className="text-xl leading-snug font-extrabold break-words">
        <Link href={`/events/${event.id}`} className="text-foreground no-underline after:absolute after:inset-0">
          {event.title}
        </Link>
      </h3>
      {event.topic ? (
        <p className="break-words text-muted">
          {event.topic}, with {event.speaker}
        </p>
      ) : null}
      <p className="flex items-start gap-2 font-semibold">
        <Icon name="calendar" className="mt-0.5 size-5 shrink-0 text-brand" />
        {eventWhen(event.starts_at, event.ends_at)}
      </p>
      <p className="flex items-start gap-2 text-sm text-muted">
        <Icon name="map-pin" className="mt-0.5 size-4 shrink-0" />
        <span className="min-w-0 break-words">{whereLabel(event)}</span>
      </p>
      <p className="flex items-start gap-2 text-sm text-muted tabular-nums">
        <Icon name="users" className="mt-0.5 size-4 shrink-0" />
        {seatsLabel(event.going_count, event.seats)}
      </p>
    </Card>
  );
}
```

- [ ] **Step 2: The list**

`app/(app)/events/page.tsx`:

```tsx
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LinkButton } from "@/components/ui/button";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { audienceFilter } from "@/lib/events/audience";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { EVENT_COLUMNS, EventCard } from "./event-card";

export const metadata: Metadata = { title: "Events" };

const DESCRIPTION =
  "Get-togethers and workshops by verified CSE members. An admin checks each one first. All times are Bangladesh time.";

const VIEWS = {
  all: { label: "All", title: "No events yet", hint: "Be the first to organise one." },
  workshops: { label: "Workshops", title: "No workshops yet", hint: "Know a topic well? Run a workshop on it." },
  going: { label: "Going", title: "You have not joined an event", hint: "Events you join appear here." },
  mine: { label: "Mine", title: "You have not created an event", hint: "Events you create appear here." },
  past: { label: "Past", title: "No past events", hint: "Events appear here when they are over." },
} as const;
type View = keyof typeof VIEWS;

export default function EventsPage({ searchParams }: PageProps<"/events">) {
  return (
    <Suspense fallback={<EventsSkeleton />}>
      <Events searchParams={searchParams} />
    </Suspense>
  );
}

function EventsSkeleton() {
  return (
    <>
      <PageHeader motif="orbit" title="Events" description={DESCRIPTION} />
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-56 rounded-2xl" />
        ))}
      </div>
    </>
  );
}

async function Events({ searchParams }: Pick<PageProps<"/events">, "searchParams">) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/sign-in?next=/events");
  const view: View = typeof params.show === "string" && params.show in VIEWS ? (params.show as View) : "all";

  const supabase = await createClient();
  const [me, groups, places] = await Promise.all([
    supabase.from("profiles").select("verification_status").eq("id", user.id).maybeSingle(),
    supabase.rpc("my_groups").maybeSingle(),
    supabase.from("event_attendees").select("event_id, state").eq("user_id", user.id),
  ]);
  const verified = !!me.data && isVerified(me.data.verification_status);
  const state = new Map((places.data ?? []).map((p) => [p.event_id, p.state] as const));

  const now = new Date().toISOString();
  const list = supabase.from("events").select(EVENT_COLUMNS);
  const forMe = audienceFilter(groups.data);
  const { data, error } =
    view === "mine"
      ? await list.eq("organiser_id", user.id).order("created_at", { ascending: false }).limit(50)
      : view === "going"
        ? await list.in("id", [...state.keys()]).neq("status", "cancelled").gt("ends_at", now).order("starts_at").limit(50)
        : view === "past"
          ? await list.or(forMe).eq("status", "approved").lte("ends_at", now).order("starts_at", { ascending: false }).limit(20)
          : view === "workshops"
            ? await list.or(forMe).eq("status", "approved").eq("type", "workshop").gt("ends_at", now).order("starts_at").limit(50)
            : await list.or(forMe).eq("status", "approved").gt("ends_at", now).order("starts_at").limit(50);

  const failed = error ?? me.error ?? groups.error ?? places.error;
  if (failed) console.error("events page failed:", failed.code);

  const create = (
    <LinkButton href="/events/new" icon="plus">
      Create an event
    </LinkButton>
  );

  return (
    <>
      <PageHeader motif="orbit" title="Events" description={DESCRIPTION} actions={verified ? create : undefined} />

      {failed ? (
        <Alert tone="danger">We could not load the events. Refresh the page to try again.</Alert>
      ) : !verified ? (
        <EmptyState
          icon="shield-check"
          title="Events are for verified members"
          description="Verify your IIUC affiliation to see, join and create events."
          action={<LinkButton href="/verify">Verify your affiliation</LinkButton>}
        />
      ) : (
        <>
          <nav aria-label="Which events" className="flex flex-wrap gap-2">
            {(Object.keys(VIEWS) as View[]).map((key) => (
              <Link
                key={key}
                href={key === "all" ? "/events" : `/events?show=${key}`}
                aria-current={view === key ? "true" : undefined}
                className={`pill inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold no-underline ${
                  view === key
                    ? "border-transparent bg-accent text-on-brand"
                    : "border-white/30 text-foreground hover:bg-white/10"
                }`}
              >
                {VIEWS[key].label}
              </Link>
            ))}
          </nav>
          {!data || data.length === 0 ? (
            <EmptyState
              icon="calendar"
              title={VIEWS[view].title}
              description={VIEWS[view].hint}
              action={
                view === "going" ? (
                  <LinkButton href="/events" variant="quiet">
                    See all events
                  </LinkButton>
                ) : view === "past" ? undefined : (
                  create
                )
              }
            />
          ) : (
            <section aria-label={VIEWS[view].label}>
              <h2 className="sr-only">{VIEWS[view].label}</h2>
              <ul className="cascade grid gap-4 md:grid-cols-2">
                {data.map((event) => (
                  <EventCard key={event.id} event={event} mine={state.get(event.id)} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
```

- [ ] **Step 3: The actions**

`app/(app)/events/actions.ts`:

```ts
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import type { EventField, EventFormState } from "@/lib/events/form-state";
import { eventMessage, isExpectedRefusal } from "@/lib/events/messages";
import { changeSchema, eventSchema } from "@/lib/events/schemas";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.uuid();

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/events");
  return user;
}

const FIELDS = [
  "type", "title", "description", "topic", "speaker", "startsAt", "endsAt", "place", "link", "seats", "audience",
] as const satisfies readonly EventField[];

function read(formData: FormData) {
  const raw = Object.fromEntries(FIELDS.map((f) => [f, formData.get(f)]));
  const values: EventFormState["values"] = {};
  for (const field of FIELDS) {
    const value = raw[field];
    if (typeof value === "string") values[field] = value.slice(0, 3100);
  }
  return { raw, values };
}

function invalid(error: z.ZodError, values: EventFormState["values"]): EventFormState {
  return {
    status: "error",
    message: "Some details need fixing. Check the fields marked below.",
    fieldErrors: z.flattenError(error).fieldErrors as EventFormState["fieldErrors"],
    values,
  };
}

function refused(action: string, error: { code: string; message: string }, values: EventFormState["values"]): EventFormState {
  if (!isExpectedRefusal(error.message)) console.error(`${action} failed:`, error.code);
  return { status: "error", message: eventMessage(error.message, "We could not save this. Nothing changed. Try again."), values };
}

export async function createEvent(_previous: EventFormState, formData: FormData): Promise<EventFormState> {
  await requireUser();
  const { raw, values } = read(formData);
  const parsed = eventSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_event", parsed.data);
  if (error) return refused("create event", error, values);
  redirect(`/events/${data}?created=1`);
}

export async function changeEvent(_previous: EventFormState, formData: FormData): Promise<EventFormState> {
  await requireUser();
  const id = idSchema.safeParse(formData.get("eventId"));
  if (!id.success) redirect("/events");
  const { raw, values } = read(formData);
  const parsed = changeSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_event", { p_event: id.data, ...parsed.data });
  if (error) return refused("change event", error, values);
  redirect(`/events/${id.data}?changed=1`);
}

export async function cancelEvent(_previous: EventFormState, formData: FormData): Promise<EventFormState> {
  await requireUser();
  const id = idSchema.safeParse(formData.get("eventId"));
  if (!id.success) redirect("/events");
  const note = String(formData.get("note") ?? "").slice(0, 500);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_event", { p_event: id.data, p_note: note });
  if (error) return refused("cancel event", error, { note });
  redirect(`/events/${id.data}?cancelled=1`);
}

/** Going, or a place in the waiting list. Plain form posts, so they work before the page's script has loaded. */
export async function joinEvent(formData: FormData) {
  await requireUser();
  const id = idSchema.safeParse(formData.get("eventId"));
  if (!id.success) redirect("/events");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_event", { p_event: id.data });
  if (error && !isExpectedRefusal(error.message)) console.error("join event failed:", error.code);
  redirect(`/events/${id.data}?${error ? "problem" : data === "going" ? "joined" : "queued"}=1`);
}

export async function leaveEvent(formData: FormData) {
  await requireUser();
  const id = idSchema.safeParse(formData.get("eventId"));
  if (!id.success) redirect("/events");
  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_event", { p_event: id.data });
  if (error && !isExpectedRefusal(error.message)) console.error("leave event failed:", error.code);
  redirect(`/events/${id.data}?${error ? "problem" : "leftevent"}=1`);
}
```

- [ ] **Step 4: The forms**

`app/(app)/events/forms.tsx`:

```tsx
"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";

import { ErrorSummary } from "@/components/form/error-summary";
import { FormSection } from "@/components/form/section";
import type { EventField, EventFormState } from "@/lib/events/form-state";
import { EVENT_TYPES, EVENT_TYPE_LABEL } from "@/lib/events/format";

import { Field, aria } from "../field";

import { cancelEvent, changeEvent, createEvent } from "./actions";

const idle: EventFormState = { status: "idle" };
type Values = NonNullable<EventFormState["values"]>;

const LABELS = [
  ["type", "Kind of event"],
  ["title", "Title"],
  ["topic", "Topic"],
  ["speaker", "Speaker"],
  ["description", "What will happen"],
  ["startsAt", "Starts"],
  ["endsAt", "Ends"],
  ["place", "Place"],
  ["link", "Online link"],
  ["seats", "Seats"],
  ["audience", "Who it is for"],
] as const satisfies readonly (readonly [EventField, string])[];

const summaryFields = (id: string) => LABELS.map(([name, label]) => [name, `${id}-${name}`, label] as const);

/** When, where and how many: the part that may also change after approval. */
function WhenAndWhere({ id, values, state }: { id: string; values: Values; state: EventFormState }) {
  const err = (f: EventField) => state.fieldErrors?.[f]?.[0];
  const input = (name: EventField, props: React.ComponentProps<"input">, hint = false) => (
    <input id={`${id}-${name}`} name={name} defaultValue={values[name]} {...aria(`${id}-${name}`, err(name), hint)} className="field" {...props} />
  );
  return (
    <>
      <div className="form-grid">
        <Field id={`${id}-startsAt`} label="Starts" error={err("startsAt")}>
          {input("startsAt", { type: "datetime-local", required: true })}
        </Field>
        <Field id={`${id}-endsAt`} label="Ends" error={err("endsAt")}>
          {input("endsAt", { type: "datetime-local", required: true })}
        </Field>
      </div>
      <Field id={`${id}-place`} label="Place" optional error={err("place")}>
        {input("place", { maxLength: 200 })}
      </Field>
      <Field
        id={`${id}-link`}
        label="Online link"
        optional
        error={err("link")}
        hint="Starts with https://. Only people who are going can see it."
      >
        {input("link", { type: "url", maxLength: 300 }, true)}
      </Field>
      <Field
        id={`${id}-seats`}
        label="Seats"
        optional
        error={err("seats")}
        hint="Leave it empty for no limit. When it is full, others join a waiting list."
      >
        {input("seats", { inputMode: "numeric", maxLength: 4 }, true)}
      </Field>
    </>
  );
}

export type AudienceChoice = { value: "community" | "batch" | "section"; label: string; unavailable?: string };

export function EventForm({ audiences, initial, admin }: { audiences: AudienceChoice[]; initial: Values; admin: boolean }) {
  const [state, formAction, pending] = useActionState(createEvent, idle);
  const id = useId();
  const values = state.values ?? initial;
  const [type, setType] = useState(initial.type ?? "gathering");
  const err = (f: EventField) => state.fieldErrors?.[f]?.[0];

  return (
    <form action={formAction} className="form-card">
      <ErrorSummary message={state.message} errors={state.fieldErrors} fields={summaryFields(id)} />

      <FormSection title="What" note="This part cannot be changed after it is approved.">
        <fieldset>
          <legend className="mb-2 text-sm font-bold">Kind of event</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {EVENT_TYPES.map((t, i) => (
              <label key={t} className="choice">
                <input
                  id={i === 0 ? `${id}-type` : undefined}
                  type="radio"
                  name="type"
                  value={t}
                  defaultChecked={(values.type ?? "gathering") === t}
                  onChange={() => setType(t)}
                />
                {t === "other" ? "Something else" : EVENT_TYPE_LABEL[t]}
              </label>
            ))}
          </div>
        </fieldset>
        <Field id={`${id}-title`} label="Title" error={err("title")}>
          <input
            id={`${id}-title`} name="title" required maxLength={120} defaultValue={values.title}
            {...aria(`${id}-title`, err("title"), false)} className="field"
          />
        </Field>
        {type === "workshop" ? (
          <div className="form-grid">
            <Field id={`${id}-topic`} label="Topic" error={err("topic")}>
              <input
                id={`${id}-topic`} name="topic" required maxLength={120} defaultValue={values.topic}
                {...aria(`${id}-topic`, err("topic"), false)} className="field"
              />
            </Field>
            <Field id={`${id}-speaker`} label="Speaker" error={err("speaker")}>
              <input
                id={`${id}-speaker`} name="speaker" required maxLength={120} defaultValue={values.speaker}
                {...aria(`${id}-speaker`, err("speaker"), false)} className="field"
              />
            </Field>
          </div>
        ) : null}
        <Field id={`${id}-description`} label="What will happen" hint="At least 20 characters." error={err("description")}>
          <textarea
            id={`${id}-description`} name="description" rows={6} required maxLength={3000} defaultValue={values.description}
            {...aria(`${id}-description`, err("description"), true)} className="field py-3"
          />
        </Field>
      </FormSection>

      <FormSection
        title="When and where"
        note={`Bangladesh time. ${admin ? "Start at least an hour from now." : "Start at least 24 hours from now, so an admin has time to check it."} You can change this part later.`}
      >
        <WhenAndWhere id={id} values={values} state={state} />
      </FormSection>

      <FormSection title="Who it is for" note="Nobody else can see it. This cannot be changed after it is approved.">
        <fieldset aria-describedby={`${id}-audience-note${err("audience") ? ` ${id}-audience-error` : ""}`}>
          <legend className="sr-only">Who it is for</legend>
          <div className="grid gap-3">
            {audiences.map((a, i) => (
              <div key={a.value} className="flex flex-col gap-1">
                <label className={`choice ${a.unavailable ? "cursor-not-allowed opacity-70" : ""}`}>
                  <input
                    id={i === 0 ? `${id}-audience` : undefined}
                    type="radio"
                    name="audience"
                    value={a.value}
                    disabled={!!a.unavailable}
                    defaultChecked={(values.audience ?? "community") === a.value && !a.unavailable}
                  />
                  {a.label}
                </label>
                {a.unavailable ? <p className="text-sm text-muted">{a.unavailable}</p> : null}
              </div>
            ))}
          </div>
          {err("audience") ? (
            <p id={`${id}-audience-error`} className="mt-2 text-sm font-semibold text-danger">
              {err("audience")}
            </p>
          ) : null}
        </fieldset>
        <p id={`${id}-audience-note`} className="text-sm leading-6 text-muted">
          {admin
            ? "Your own events are published at once."
            : "An admin reads every event before anyone else sees it. That includes events for a section, and the admin may be a man or a woman."}
        </p>
      </FormSection>

      <div className="form-footer form-pin">
        <Link href="/events" className="button button-quiet">
          Cancel
        </Link>
        <button type="submit" disabled={pending} className="button button-primary">
          {pending ? "Sending…" : admin ? "Publish" : "Send for approval"}
        </button>
      </div>
    </form>
  );
}

export function ChangeForm({ eventId, initial }: { eventId: string; initial: Values }) {
  const [state, formAction, pending] = useActionState(changeEvent, idle);
  const id = useId();
  return (
    <form action={formAction} className="flex flex-col gap-5 pt-3">
      <input type="hidden" name="eventId" value={eventId} />
      <ErrorSummary message={state.message} errors={state.fieldErrors} fields={summaryFields(id)} />
      <WhenAndWhere id={id} values={state.values ?? initial} state={state} />
      <p className="text-sm text-muted">Everyone going or waiting is told when the time, place or link changes.</p>
      <button type="submit" disabled={pending} className="button button-primary self-start">
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}

/** An organiser just confirms; an admin cancelling someone else's event writes why. */
export function CancelForm({ eventId, needsReason, waiting }: { eventId: string; needsReason: boolean; waiting: boolean }) {
  const [state, formAction, pending] = useActionState(cancelEvent, idle);
  const id = useId();
  return (
    <form action={formAction} className="flex flex-col gap-3 pt-2">
      <input type="hidden" name="eventId" value={eventId} />
      <p className="text-sm leading-6 text-muted">
        {waiting ? "It will not be checked or shown to anyone." : "Everyone going or waiting is told."} It cannot be undone.
      </p>
      {needsReason ? (
        <Field id={`${id}-note`} label="Reason" hint="The organiser will see it. Others will not.">
          <textarea
            id={`${id}-note`} name="note" rows={2} required maxLength={500} defaultValue={state.values?.note}
            {...aria(`${id}-note`, undefined, true)} className="field py-3"
          />
        </Field>
      ) : null}
      {state.message ? (
        <p role="alert" className="text-sm font-semibold text-danger">
          {state.message}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="button button-quiet min-h-11 self-start px-4 text-sm">
        {pending ? "Cancelling…" : waiting ? "Yes, withdraw it" : "Yes, cancel this event"}
      </button>
    </form>
  );
}
```

- [ ] **Step 5: The create page**

`app/(app)/events/new/page.tsx`:

```tsx
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { LinkButton } from "@/components/ui/button";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import type { EventFormState } from "@/lib/events/form-state";
import { sectionLabel } from "@/lib/groups/section";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { type AudienceChoice, EventForm } from "../forms";

export const metadata: Metadata = { title: "Create an event" };

export default function NewEventPage({ searchParams }: PageProps<"/events/new">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-4xl rounded-2xl" />}>
      <NewEvent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewEvent({ searchParams }: Pick<PageProps<"/events/new">, "searchParams">) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/sign-in?next=/events/new");

  const supabase = await createClient();
  const from = z.uuid().safeParse(params.from);
  const [me, groups, old] = await Promise.all([
    supabase.from("profiles").select("verification_status, role").eq("id", user.id).maybeSingle(),
    supabase.rpc("my_groups").maybeSingle(),
    // An event that was not approved, to send again. The times are left out: they have usually passed.
    from.success
      ? supabase
          .from("events")
          .select("type, title, description, topic, speaker, place, seats, audience, event_links(url)")
          .eq("id", from.data)
          .eq("organiser_id", user.id)
          .maybeSingle()
      : null,
  ]);

  const title = <PageHeader motif="orbit" title="Create an event" />;
  if (me.error || groups.error || !me.data) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        {title}
        <Alert tone="danger">We could not load this page. Refresh it to try again.</Alert>
      </div>
    );
  }
  if (!isVerified(me.data.verification_status)) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        {title}
        <EmptyState
          icon="shield-check"
          title="Only verified members can create events."
          description="Check your verification to see what is left to do."
          action={<LinkButton href="/verify">Check your verification</LinkButton>}
        />
        <Link href="/events">Back to events</Link>
      </div>
    );
  }

  const g = groups.data;
  const audiences: AudienceChoice[] = [
    { value: "community", label: "All of CSE" },
    g?.batch
      ? { value: "batch", label: `My batch (${g.batch})` }
      : { value: "batch", label: "My batch", unavailable: "Your batch is not set. Ask an admin to add it." },
    g?.batch && g.section_letter && g.section_gender
      ? { value: "section", label: `My section (${g.batch}, ${sectionLabel(g.section_letter, g.section_gender)})` }
      : { value: "section", label: "My section", unavailable: "Your section is not confirmed yet." },
  ];
  const o = old?.data;
  const initial: NonNullable<EventFormState["values"]> = o
    ? {
        type: o.type,
        title: o.title,
        description: o.description,
        topic: o.topic ?? "",
        speaker: o.speaker ?? "",
        place: o.place ?? "",
        link: o.event_links?.url ?? "",
        seats: o.seats ? String(o.seats) : "",
        audience: o.audience,
      }
    : {};

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      {title}
      {o ? <Alert tone="info">We filled in the details of your earlier event. Choose the time again.</Alert> : null}
      <EventForm audiences={audiences} initial={initial} admin={me.data.role === "admin"} />
    </div>
  );
}
```

- [ ] **Step 6: One event**

`app/(app)/events/[id]/page.tsx`:

```tsx
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { SidePanelLayout } from "@/components/ui/browse";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { EVENT_TYPE_LABEL, audienceLabel, eventWhen, seatsLabel, toDhakaInput } from "@/lib/events/format";
import { createClient } from "@/lib/supabase/server";

import { joinEvent, leaveEvent } from "../actions";
import { EVENT_COLUMNS, EVENT_STATUS, whereLabel } from "../event-card";
import { CancelForm, ChangeForm } from "../forms";

export const metadata: Metadata = { title: "Event" };

// Fixed messages looked up by code, so nothing from the URL is shown as text.
const NOTICES = {
  joined: "You are going.",
  queued: "It is full, so you are on the waiting list. We tell you if a seat opens up.",
  leftevent: "You are no longer on the list.",
  changed: "Saved.",
  cancelled: "Cancelled.",
} as const;

export default function EventPage({ params, searchParams }: PageProps<"/events/[id]">) {
  return (
    <Suspense fallback={<EventSkeleton />}>
      <Event params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function EventSkeleton() {
  return (
    <>
      <Skeleton className="h-28 rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-10">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    </>
  );
}

async function Event({ params, searchParams }: Pick<PageProps<"/events/[id]">, "params" | "searchParams">) {
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!user) redirect(`/sign-in?next=/events/${encodeURIComponent(id)}`);
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const [found, me, place, line, decision] = await Promise.all([
    // The link comes back only for someone going, the organiser and admins (row security).
    supabase
      .from("events")
      .select(`${EVENT_COLUMNS}, description, organiser_id, organiser:profiles!events_organiser_id_fkey(full_name, visibility), event_links(url)`)
      .eq("id", id)
      .maybeSingle(),
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    supabase.from("event_attendees").select("state").eq("event_id", id).eq("user_id", user.id).maybeSingle(),
    supabase.rpc("my_place_in_line", { p_event: id }),
    supabase.from("event_decisions").select("action, reason").eq("event_id", id).not("reason", "is", null).limit(1).maybeSingle(),
  ]);
  if (found.error) {
    console.error("event page failed:", found.error.code);
    return <Alert tone="danger">We could not load this event. Refresh the page to try again.</Alert>;
  }
  const event = found.data;
  if (!event) notFound();

  const now = new Date().getTime();
  const started = Date.parse(event.starts_at) <= now;
  const over = Date.parse(event.ends_at) <= now;
  const organiser = event.organiser_id === user.id;
  const admin = me.data?.role === "admin";
  const open = event.status === "approved" && !started;
  const full = event.seats !== null && event.going_count >= event.seats;
  const url = event.event_links?.url;
  // Refused for an organiser who has left the group, which hides the controls too.
  const people = organiser || admin ? await supabase.rpc("event_people", { p_event: id }) : null;
  const runs = organiser && (event.status === "waiting" || !people?.error);

  const noticeKey = (Object.keys(NOTICES) as (keyof typeof NOTICES)[]).find((key) => query[key] !== undefined);
  const created =
    query.created !== undefined && organiser
      ? event.status === "waiting"
        ? "Sent. An admin will check it, and we tell you when they have."
        : event.status === "approved"
          ? "Published."
          : null
      : null;

  const mine = place.data?.state;
  const panel = (
    <>
      <section aria-labelledby="going-heading" className="flex flex-col gap-4">
        <h2 id="going-heading" className="text-lg font-bold">
          {organiser ? "Your event" : "Are you going?"}
        </h2>
        <p className="font-semibold tabular-nums">{seatsLabel(event.going_count, event.seats)}</p>
        {event.status !== "approved" ? (
          <p className="text-muted">
            {event.status === "waiting" ? "It is not open yet." : "It is not open."}
          </p>
        ) : over ? (
          <p className="text-muted">It is over.</p>
        ) : organiser ? null : mine ? (
          <>
            <p className="text-muted">
              {mine === "going"
                ? "You are going."
                : `You are number ${line.data ?? "?"} in the waiting list.`}
            </p>
            {started ? null : (
              <form action={leaveEvent}>
                <input type="hidden" name="eventId" value={event.id} />
                <button type="submit" className="button button-quiet w-full">
                  {mine === "going" ? "I cannot go" : "Leave the waiting list"}
                </button>
              </form>
            )}
          </>
        ) : started ? (
          <p className="text-muted">It has started.</p>
        ) : (
          <form action={joinEvent} className="flex flex-col gap-3">
            <input type="hidden" name="eventId" value={event.id} />
            <button type="submit" className="button button-primary w-full">
              {full ? "Join the waiting list" : "Going"}
            </button>
            <p className="text-sm text-muted">The organiser and admins will see your name.</p>
          </form>
        )}
        {url && event.status === "approved" && !over ? (
          <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="button button-primary w-full text-center">
            Open the online link (new tab)
          </a>
        ) : event.online && open && !url ? (
          <p className="text-sm text-muted">People who are going see the online link here.</p>
        ) : null}
      </section>

      {people && !people.error ? (
        <section aria-labelledby="people-heading" className="border-t border-border pt-6">
          <h2 id="people-heading" className="text-lg font-bold">
            Names
          </h2>
          {people.data.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Nobody has joined yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {people.data.map((p) => (
                <li key={p.user_id} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 font-semibold break-words">
                    {p.open_profile ? <Link href={`/members/${p.user_id}`}>{p.full_name}</Link> : p.full_name}
                  </span>
                  <span className="shrink-0 text-muted">{p.state === "going" ? "Going" : "Waiting"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {(runs && (event.status === "waiting" || event.status === "approved") && !over) ||
      (admin && event.status === "approved" && !over) ? (
        <section aria-labelledby="manage-heading" className="border-t border-border pt-6">
          <h2 id="manage-heading" className="text-lg font-bold">
            Manage
          </h2>
          <details className="mt-2">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-danger">
              {event.status === "waiting" ? "Withdraw this event" : "Cancel this event"}
            </summary>
            <CancelForm eventId={event.id} needsReason={!runs} waiting={event.status === "waiting"} />
          </details>
        </section>
      ) : null}
    </>
  );

  return (
    <>
      <PageHeader motif="orbit" title={event.title} />
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="ink">{EVENT_TYPE_LABEL[event.type]}</Badge>
        <Badge>{audienceLabel(event)}</Badge>
        {event.status === "approved" && !organiser ? null : (
          <Badge tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].text}</Badge>
        )}
      </div>

      {created || noticeKey ? <Alert tone="success">{created ?? (noticeKey ? NOTICES[noticeKey] : null)}</Alert> : null}
      {query.problem !== undefined ? (
        <Alert tone="danger">That did not work. The event may have started or been cancelled.</Alert>
      ) : null}
      {event.status === "cancelled" && query.cancelled === undefined ? (
        <Alert tone="warn" title="This event was cancelled.">
          {decision.data?.reason ? `An admin wrote: ${decision.data.reason}` : null}
        </Alert>
      ) : null}
      {event.status === "rejected" || event.status === "expired" ? (
        <Alert tone="warn" title={event.status === "rejected" ? "An admin did not approve this." : "Its start time passed before an admin could check it."}>
          {decision.data?.reason ? <p>They wrote: {decision.data.reason}</p> : null}
          {organiser ? (
            <p className="mt-3">
              <LinkButton href={`/events/new?from=${event.id}`} variant="quiet">
                Use these details again
              </LinkButton>
            </p>
          ) : null}
        </Alert>
      ) : null}

      <SidePanelLayout panel={panel} panelLabel="Going and managing">
        <Card className="flex flex-col gap-5">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {[
              ["When", eventWhen(event.starts_at, event.ends_at)],
              ["Where", whereLabel(event)],
              ...(event.topic ? [["Topic", event.topic], ["Speaker", event.speaker ?? ""]] : []),
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="font-semibold break-words">{value}</dd>
              </div>
            ))}
            <div className="flex flex-col gap-1">
              <dt className="text-sm text-muted">Organiser</dt>
              <dd className="font-semibold break-words">
                {event.organiser && event.organiser_id && event.organiser.visibility !== "private" ? (
                  <Link href={`/members/${event.organiser_id}`}>{event.organiser.full_name}</Link>
                ) : (
                  event.organiser?.full_name || "A verified member"
                )}
              </dd>
            </div>
          </dl>
          <section aria-labelledby="about-heading" className="border-t border-border pt-5">
            <h2 id="about-heading" className="text-xl font-bold">
              What will happen
            </h2>
            <p className="mt-2 max-w-prose leading-7 break-words whitespace-pre-line">{event.description}</p>
          </section>
        </Card>

        {runs && open ? (
          <Card as="section">
            <details open={query.change !== undefined}>
              <summary className="min-h-11 cursor-pointer py-2 text-lg font-bold">Change the time, place or seats</summary>
              {/* Keyed on what is saved, so the form shows the new values after a change. */}
              <ChangeForm
                key={[event.starts_at, event.ends_at, event.place, url, event.seats].join("|")}
                eventId={event.id}
                initial={{
                  startsAt: toDhakaInput(event.starts_at),
                  endsAt: toDhakaInput(event.ends_at),
                  place: event.place ?? "",
                  link: url ?? "",
                  seats: event.seats ? String(event.seats) : "",
                }}
              />
            </details>
          </Card>
        ) : null}
        <Link href="/events">Back to events</Link>
      </SidePanelLayout>
    </>
  );
}
```

- [ ] **Step 7: Run the checks and commit**

Run: `npm run typecheck; npm run lint; npm run build`
Expected: PASS, with `/events`, `/events/new` and `/events/[id]` in the route list. If the type checker says `event_links` is a list, the generated types lack `isOneToOne` for that key: regenerate them, do not cast.

```powershell
git add app
git commit -m "Add the pages to find, create and join events (D-061)"
```

---

### Task 4: The approval queue

**Files:**
- Create: `app/(app)/admin/events/actions.ts`, `app/(app)/admin/events/decision-form.tsx`, `app/(app)/admin/events/page.tsx`
- Modify: `app/(app)/dashboard/page.tsx` (the admin links)

**Interfaces:**
- Consumes: `decide_event` (Task 2), `EVENT_COLUMNS`, `whereLabel` (Task 3), `getCurrentAdmin`.

- [ ] **Step 1: The action**

`app/(app)/admin/events/actions.ts`:

```ts
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentAdmin } from "@/lib/auth/admin";
import type { EventFormState } from "@/lib/events/form-state";
import { eventMessage, isExpectedRefusal } from "@/lib/events/messages";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ eventId: z.uuid(), decision: z.enum(["approve", "reject"]), note: z.string().max(500) });

export async function decideEvent(_previous: EventFormState, formData: FormData): Promise<EventFormState> {
  // The page checks this too; an action can be called without the page. The database checks again.
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");

  const parsed = schema.safeParse({
    eventId: formData.get("eventId"),
    decision: formData.get("decision"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { status: "error", message: "Reload the page and try again." };

  const { eventId, decision, note } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_event", { p_event: eventId, p_approve: decision === "approve", p_note: note });
  if (error) {
    if (!isExpectedRefusal(error.message)) console.error("decide event failed:", error.code);
    return {
      status: "error",
      message: eventMessage(error.message, "We could not save the decision. Nothing changed. Try again."),
      values: { note },
    };
  }
  redirect(`/admin/events?done=${decision}`);
}
```

- [ ] **Step 2: The form**

`app/(app)/admin/events/decision-form.tsx`:

```tsx
"use client";

import { useActionState, useId } from "react";

import type { EventFormState } from "@/lib/events/form-state";

import { Field, aria } from "../../field";

import { decideEvent } from "./actions";

const idle: EventFormState = { status: "idle" };

export function EventDecisionForm({ eventId, title }: { eventId: string; title: string }) {
  const [state, formAction, pending] = useActionState(decideEvent, idle);
  const id = useId();
  return (
    <form action={formAction} className="flex flex-col gap-4 border-t border-border pt-5">
      <input type="hidden" name="eventId" value={eventId} />
      <Field id={`${id}-note`} label="Reason" hint="Required when you reject. The organiser will see it." error={state.message}>
        <textarea
          id={`${id}-note`} name="note" rows={2} maxLength={500} defaultValue={state.values?.note}
          {...aria(`${id}-note`, state.message, true)} className="field py-3"
        />
      </Field>
      {state.message ? <p role="alert" className="sr-only">{state.message}</p> : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" name="decision" value="approve" disabled={pending} className="button button-primary">
          Approve <span className="sr-only">{title}</span>
        </button>
        <button type="submit" name="decision" value="reject" disabled={pending} className="button button-quiet border-danger text-danger">
          Reject <span className="sr-only">{title}</span>
        </button>
      </div>
    </form>
  );
}
```

- [ ] **Step 3: The page**

`app/(app)/admin/events/page.tsx`:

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
import { EVENT_TYPE_LABEL, audienceLabel, eventWhen } from "@/lib/events/format";
import { createClient } from "@/lib/supabase/server";
import { relativeTime } from "@/lib/ui/format";

import { EVENT_COLUMNS } from "../../events/event-card";

import { EventDecisionForm } from "./decision-form";

export const metadata: Metadata = { title: "Events to check" };

// Fixed messages looked up by code, so nothing from the URL is shown as text.
const NOTICES: Record<string, string> = {
  approve: "Approved. Its audience can see it now, and the organiser was told.",
  reject: "Rejected. The organiser can read your reason.",
};

export default function EventQueuePage({ searchParams }: PageProps<"/admin/events">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-2xl" />}>
      <Queue searchParams={searchParams} />
    </Suspense>
  );
}

async function Queue({ searchParams }: Pick<PageProps<"/admin/events">, "searchParams">) {
  const [params, admin] = await Promise.all([searchParams, getCurrentAdmin()]);
  if (!admin) redirect("/dashboard");

  const supabase = await createClient();
  const { data: events, error } = await supabase
    .from("events")
    .select(`${EVENT_COLUMNS}, description, created_at, organiser:profiles!events_organiser_id_fkey(id, full_name), event_links(url)`)
    .eq("status", "waiting")
    .gt("starts_at", new Date().toISOString())
    .order("starts_at");
  if (error) {
    console.error("event queue failed:", error.code);
    return <Alert tone="danger">We could not load the events. Refresh the page to try again.</Alert>;
  }
  const notice = typeof params.done === "string" ? NOTICES[params.done] : undefined;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        motif="check"
        title="Events to check"
        description="Approve an event only if it is real, safe and meant for the people it names. What you approve here cannot be rewritten later."
        actions={<Badge tone={events.length > 0 ? "warn" : "neutral"}>{events.length} waiting</Badge>}
      />
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      {events.length === 0 ? (
        <EmptyState icon="calendar" title="No events are waiting." description="New ones appear here, the soonest first." />
      ) : (
        <ul className="flex flex-col gap-4">
          {events.map((event) => (
            <Card as="li" key={event.id} className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="ink">{EVENT_TYPE_LABEL[event.type]}</Badge>
                <Badge tone="accent">For {audienceLabel(event)}</Badge>
              </div>
              <h2 className="text-xl font-extrabold break-words">{event.title}</h2>
              <p className="max-w-prose leading-7 break-words whitespace-pre-line">{event.description}</p>
              <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {[
                  ["When", eventWhen(event.starts_at, event.ends_at)],
                  ["Place", event.place ?? "None, online only"],
                  ...(event.topic ? [["Topic", event.topic], ["Speaker", event.speaker ?? ""]] : []),
                  ["Seats", event.seats ? String(event.seats) : "No limit"],
                  // Shown as text: an admin reads where it goes before anyone clicks it.
                  ["Online link", event.event_links?.url ?? "None"],
                  ["Sent", relativeTime(event.created_at)],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="font-semibold break-words">{value}</dd>
                  </div>
                ))}
                <div className="min-w-0">
                  <dt className="text-sm text-muted">Organiser</dt>
                  <dd className="font-semibold break-words">
                    {event.organiser ? (
                      <Link href={`/members/${event.organiser.id}`}>{event.organiser.full_name || "Name not given"}</Link>
                    ) : (
                      "Account deleted"
                    )}
                  </dd>
                </div>
              </dl>
              <EventDecisionForm eventId={event.id} title={event.title} />
            </Card>
          ))}
        </ul>
      )}
      <Link href="/dashboard" className="self-start">
        Back to Home
      </Link>
    </div>
  );
}
```

- [ ] **Step 4: Link it with the number waiting**

In `app/(app)/dashboard/page.tsx`, before `const adminLink =`:

```tsx
  const waitingEvents =
    profile.role === "admin"
      ? await supabase
          .from("events")
          .select("id", { count: "exact", head: true })
          .eq("status", "waiting")
          .gt("starts_at", new Date().toISOString())
      : null;
```

and after the "Student directory" link:

```tsx
        <Link href="/admin/events">Events to check ({waitingEvents?.count ?? 0})</Link>
```

- [ ] **Step 5: Run the checks and commit**

Run: `npm run typecheck; npm run lint; npm run build`
Expected: PASS, with `/admin/events`.

```powershell
git add app
git commit -m "Let admins approve or reject events (D-061)"
```

---

### Task 5: Home, Mentoring, the menu and the wording

**Files:**
- Modify: `app/(app)/dashboard/page.tsx`, `app/(app)/sessions/page.tsx`, `components/shell/nav-links.tsx`, `app/privacy/page.tsx`, `components/content/faq-data.tsx`, `e2e/names.py`

- [ ] **Step 1: Change the menu check first**

In `e2e/names.py`: the desktop list becomes `["Home", "Network", "Mentoring", "Events", "Jobs"]` and is compared with `got[:5]`; the phone list stays `["Home", "Network", "Mentoring", "Jobs", "Profile"]`. Reword the check's name to match. Add, after the desktop check:

```python
    page.set_viewport_size({"width": 768, "height": 900})
    goto(page, "/events")
    wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check("the five-item menu fits at 768 px", wide <= 0, f"{wide}px over")
    page.set_viewport_size({"width": 1280, "height": 900})
```

- [ ] **Step 2: The menu**

In `components/shell/nav-links.tsx`, add to `items` between Mentoring and Jobs:

```tsx
  { href: "/events", label: "Events", tab: "Events", icon: "calendar", match: ["/events"] },
```

and in `TabBar` map over `[...items.filter((item) => item.href !== "/events"), profile]`, with the comment `{/* Five places fit. Events is reached from Home until the feed takes a place (roadmap, 3 December). */}` above the list.

- [ ] **Step 3: Home**

In `app/(app)/dashboard/page.tsx`, import `EVENT_COLUMNS, EventCard` from `../events/event-card` and `audienceFilter` from `@/lib/events/audience`. After the `Promise.all` that starts with `people`:

```tsx
  const [{ data: groups }, { data: places }] = await Promise.all([
    supabase.rpc("my_groups").maybeSingle(),
    supabase.from("event_attendees").select("event_id, state").eq("user_id", user.id),
  ]);
  const events = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .or(audienceFilter(groups))
    .eq("status", "approved")
    .gt("ends_at", new Date().toISOString())
    .order("starts_at")
    .limit(3);
  const going = new Map((places ?? []).map((p) => [p.event_id, p.state] as const));
```

Before the section with `id="people-heading"`:

```tsx
      <section aria-labelledby="events-heading" className="flex flex-col gap-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="events-heading" className="text-2xl font-extrabold">
            Events
          </h2>
          <Link href="/events">All events</Link>
        </div>
        {events.error ? (
          <p className="text-muted">We could not load the events.</p>
        ) : events.data.length === 0 ? (
          <p className="text-muted">
            No events yet. <Link href="/events/new">Create the first one</Link>
          </p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {events.data.map((event) => (
              <EventCard key={event.id} event={event} mine={going.get(event.id)} />
            ))}
          </ul>
        )}
      </section>
```

- [ ] **Step 4: Mentoring**

In `app/(app)/sessions/page.tsx`, the same two imports (the card from `../events/event-card`). After the `for` loop that logs failed queries:

```tsx
  const { data: groups } = await supabase.rpc("my_groups").maybeSingle();
  const workshops = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .or(audienceFilter(groups))
    .eq("status", "approved")
    .eq("type", "workshop")
    .gt("ends_at", new Date().toISOString())
    .order("starts_at")
    .limit(3);
```

Change the descriptions to begin "Learn in a workshop, or meet one to one for 15, 20 or 30 minutes." followed by the existing sentences about asking and accepting. Before the `<ol aria-label="How a session works"`:

```tsx
      <section aria-labelledby="workshops-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="workshops-heading" className="text-xl font-semibold">
            Upcoming workshops
          </h2>
          <span className="flex flex-wrap gap-x-5">
            <Link href="/events?show=workshops">All workshops</Link>
            {verified ? <Link href="/events/new">Run one</Link> : null}
          </span>
        </div>
        {workshops.error ? (
          <p role="alert" className="text-danger">
            {LOAD_ERROR}
          </p>
        ) : workshops.data.length === 0 ? (
          <p className="text-muted">No workshops are planned yet.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {workshops.data.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </ul>
        )}
      </section>

      <h2 className="text-xl font-semibold">One to one</h2>
```

- [ ] **Step 5: The wording**

`app/privacy/page.tsx`, in `kept` after "Jobs":

```tsx
  ["Events", "Events you create, which ones you join, and an admin's decision on each."],
```

In `seen` before "Notifications":

```tsx
  ["An event", "The people it is for: all verified members, one batch or one section. Admins read every event, including a section's, because they approve it."],
  ["That you are going to an event", "The organiser and admins see your name. Others see only how many are going."],
  ["An event's online link", "People who are going, the organiser and admins."],
```

`components/content/faq-data.tsx`, a new group before `jobs`:

```tsx
  {
    id: "events",
    title: "Events",
    items: [
      {
        q: "Who can create an event?",
        a: (
          <p>
            Any verified member, for all of CSE, their own batch or their own section. An admin checks it before
            anyone else sees it, so send it at least 24 hours before it starts. <Link href="/events/new">Create one</Link>.
          </p>
        ),
      },
      {
        q: "Who can see an event for my section?",
        a: (
          <p>
            Your section and the admins. An admin has to read it to approve it, and may be a man or a woman.
          </p>
        ),
      },
      {
        q: "What happens when an event is full?",
        a: <p>You join a waiting list. When someone leaves, the first in line gets the seat and is told.</p>,
      },
      {
        q: "Can I change an event after it is approved?",
        a: <p>You can change the time, place, link and seats, or cancel it. The title, text and audience stay as approved.</p>,
      },
    ],
  },
```

- [ ] **Step 6: Run the checks and commit**

Run: `npm run typecheck; npm run lint; npm test`
Expected: PASS.

```powershell
git add app components e2e/names.py
git commit -m "Show events on Home and Mentoring, and say who sees them (D-061)"
```

---

### Task 6: Demo data and browser checks

**Files:**
- Create: `supabase/demo/demo_events.sql`, `e2e/events.py`
- Modify: `supabase/demo/demo_cleanup.sql`, `e2e/test_accounts.sql`

- [ ] **Step 1: The made-up events**

`supabase/demo/demo_events.sql`:

```sql
-- Made-up events for testers (D-061). NOT a migration. Run after demo_directory.sql.
-- Days count from when it is run, so run it again (after the first line of demo_cleanup.sql) when they have passed.
-- The audience is copied from the organiser, as create_event does.
insert into public.events (id, organiser_id, type, title, description, topic, speaker, starts_at, ends_at,
                           place, online, seats, audience, department, batch, section_letter, section_gender, status, approved_at)
select ('d5000000-0000-4000-8000-00000000000' || v.n)::uuid, p.id, v.type::public.event_type, v.title, v.description, v.topic, v.speaker,
       d.start_at, d.start_at + v.length, v.place, v.online, v.seats, v.audience::public.audience_kind,
       case when v.audience <> 'community' then p.department end, case when v.audience <> 'community' then p.batch end,
       case when v.audience = 'section' then ms.section_letter end, case when v.audience = 'section' then ms.section_gender end,
       'approved', now()
  from (values
    (1, 'd3000000-0000-4000-8000-000000000005', 'gathering', 'CSE alumni and students evening',
     'Meet graduates who work in software, over tea. Short introductions first, then open talk. No presentation and no fee.',
     null, null, 9, time '17:30', interval '2 hours 30 minutes', 'Central auditorium lobby, Kumira campus', false, 120, 'community'),
    (2, 'd3000000-0000-4000-8000-000000000001', 'workshop', 'Your first backend interview',
     'What interviewers ask for a junior backend job, with two live practice rounds. Bring a question you could not answer before.',
     'Backend interviews', 'Rahim Chowdhury', 6, time '20:00', interval '1 hour 30 minutes', null, true, 40, 'community'),
    (3, 'd3000000-0000-4000-8000-000000000002', 'workshop', 'How a phone call crosses a network',
     'A walk through a mobile core network with simple diagrams. Useful if you liked the networking course or wonder about telecom jobs.',
     'Mobile networks', 'Nusrat Jahan', 13, time '15:00', interval '2 hours', 'Networking lab, 3rd floor', true, 8, 'community'),
    (4, 'd3000000-0000-4000-8000-000000000003', 'other', 'Product quiz night',
     'Teams of three guess why well-known apps work the way they do. Small prizes, no preparation needed.',
     null, null, 16, time '19:00', interval '2 hours', null, true, null, 'community'),
    (5, 'd3000000-0000-4000-8000-000000000004', 'gathering', 'Batch breakfast before finals',
     'Breakfast together and a last look at the routine. Pay for what you eat.',
     null, null, 4, time '08:30', interval '1 hour 30 minutes', 'Cafeteria, ground floor', false, null, 'batch'),
    (6, 'd4000000-0000-4000-8000-000000000007', 'gathering', 'Section study circle',
     'We solve last year''s database questions together. Bring your notes and one question you are stuck on.',
     null, null, 7, time '14:00', interval '2 hours', 'Library, group room 2', false, 15, 'section')
  ) v(n, organiser, type, title, description, topic, speaker, days, at, length, place, online, seats, audience)
  join public.profiles p on p.id = v.organiser::uuid
  left join public.member_sections ms on ms.user_id = p.id
  cross join lateral (
    select ((now() at time zone 'Asia/Dhaka')::date + v.days + v.at) at time zone 'Asia/Dhaka' as start_at
  ) d;

insert into public.event_links (event_id, url)
select id, 'https://example.com/demo-meeting' from public.events where id::text like 'd5000000-%' and online;

-- Some demo members are going; the third event is full and has a waiting list.
insert into public.event_attendees (event_id, user_id, state, joined_at)
select x.event_id, x.user_id,
       case when x.seats is null or x.place <= x.seats then 'going' else 'waiting' end::public.attendance_state,
       now() + x.place * interval '1 second'
  from (
    select e.id as event_id, p.id as user_id, e.seats,
           row_number() over (partition by e.id order by md5(p.id::text || e.id::text)) as place
      from public.events e
      join public.profiles p on p.id::text ~ '^d[34]000000-' and p.id <> e.organiser_id and private.in_event_audience(p.id, e)
     where e.id::text like 'd5000000-%'
  ) x
 where x.place <= 11;
update public.events e
   set going_count = (select count(*) from public.event_attendees a where a.event_id = e.id and a.state = 'going')
 where e.id::text like 'd5000000-%';

select title, audience, batch, going_count, seats from public.events where id::text like 'd5000000-%' order by id;
```

In `supabase/demo/demo_cleanup.sql`, above the line that deletes the users (so nobody is told that an event was cancelled):

```sql
delete from public.events where id::text like 'd5000000-%' or organiser_id::text like 'd3000000-%' or organiser_id::text like 'd4000000-%';
```

- [ ] **Step 2: The test-account blocks**

Append to `e2e/test_accounts.sql`, above the "WHEN REAL MEMBERS" block. Batch 999 does not exist, so no real or demo member sees or hears of these events:

```sql
-- BEFORE e2e/events.py or scripts/events-last-seat.mjs: all three are in the made-up batch 999,
-- section Z (female), and tmp-forms-1 is an admin for the length of the run only.
begin;
select private.transition_verification(id, 'verified_student', null, 'e2e', null) from public.profiles
 where id = 'e2ef4000-0000-4000-8000-000000000003' and verification_status = 'email_verified';
update public.profiles set department = 'CSE', batch = '999' where id::text like 'e2ef4000-%';
insert into public.member_sections (user_id, section_letter, section_gender)
select id, 'Z', 'F' from public.profiles where id::text like 'e2ef4000-%' on conflict (user_id) do nothing;
update public.profiles set role = 'admin' where id = 'e2ef4000-0000-4000-8000-000000000001';
commit;

-- AFTER e2e/events.py or scripts/events-last-seat.mjs, always. Run it before another run too.
begin;
update public.profiles set role = 'member' where id::text like 'e2ef4000-%';
delete from public.events where organiser_id::text like 'e2ef4000-%';
delete from public.event_attendees where user_id::text like 'e2ef4000-%';
delete from public.member_sections where user_id::text like 'e2ef4000-%';
delete from public.notifications where user_id::text like 'e2ef4000-%';
update public.profiles set department = null, batch = null where id::text like 'e2ef4000-%';
select private.transition_verification(id, 'email_verified', null, 'e2e reset', null) from public.profiles
 where id = 'e2ef4000-0000-4000-8000-000000000003' and verification_status = 'verified_student';
commit;
```

- [ ] **Step 3: The browser check**

`e2e/events.py`:

```python
"""Events (D-061): create, approve, join, wait, change, cancel, reject and send again.

    FORMS_PASSWORD=... python e2e/events.py     # against a server on :3000

Uses the lasting accounts, all in the made-up batch 999. Run the two events blocks of
e2e/test_accounts.sql, before and after. 2 organises, 1 is the admin, 3 joins.
"""
import datetime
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
LINK = "https://meet.example.com/e2e"
DHAKA = datetime.timezone(datetime.timedelta(hours=6))
failed = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""), flush=True)
    if not ok:
        failed.append(name)


def at(days, hour):
    day = datetime.datetime.now(DHAKA) + datetime.timedelta(days=days)
    return day.replace(hour=hour, minute=0).strftime("%Y-%m-%dT%H:%M")


def soon(hours):
    return (datetime.datetime.now(DHAKA) + datetime.timedelta(hours=hours)).strftime("%Y-%m-%dT%H:%M")


def goto(page, path):
    page.goto(path if path.startswith("http") else BASE + path)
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
    page.screenshot(path=str(SHOTS / f"events-{name}.png"), full_page=True)


def text(page):
    return page.inner_text("main")


def fill(page, title, audience, days=3, place="Central field", link="", seats=""):
    page.get_by_label("Title").fill(title)
    page.get_by_label("What will happen").fill("A made-up event for a browser check. Nobody should come.")
    page.get_by_label("Starts", exact=True).fill(at(days, 18))
    page.get_by_label("Ends", exact=True).fill(at(days, 20))
    page.get_by_label(re.compile("^Place")).fill(place)
    page.get_by_label(re.compile("^Online link")).fill(link)
    page.get_by_label(re.compile("^Seats")).fill(seats)
    page.get_by_label(re.compile(audience)).check()


def send(page, button="Send for approval"):
    page.get_by_role("button", name=button).click()


def decide(adm, title, button, note=""):
    goto(adm, "/admin/events")
    card = adm.locator("li").filter(has=adm.get_by_role("heading", name=title)).first
    card.get_by_label("Reason").fill(note)
    card.get_by_role("button", name=re.compile(f"^{button}")).click()
    return card


with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []

    def person(n):
        page = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True).new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        sign_in(page, n)
        return page

    adm, org, new = person(1), person(2), person(3)

    # 1. Create
    goto(org, "/events/new")
    check("topic and speaker are only for a workshop", org.get_by_label("Topic").count() == 0)
    org.get_by_label("Workshop").check()
    check("a workshop asks for them", org.get_by_label("Topic").is_visible() and org.get_by_label("Speaker").is_visible())
    audit(org, "create")
    org.get_by_label("Get-together").check()
    fill(org, "E2E section evening", "^My section", place="", link="", seats="1")
    send(org)
    org.locator("p[id$='-place-error']").wait_for(timeout=30000)
    check("a place or a link is needed", "place" in org.locator("p[id$='-place-error']").inner_text())
    check("what was typed is kept", org.get_by_label("Title").input_value() == "E2E section evening")
    fill(org, "E2E section evening", "^My section", days=0, link=LINK, seats="1")
    org.get_by_label("Starts", exact=True).fill(soon(2))
    org.get_by_label("Ends", exact=True).fill(soon(3))
    send(org)
    org.get_by_text("at least 24 hours from now, so an admin has time to check it.").first.wait_for(timeout=30000)
    check("a start too soon is refused in plain words", org.locator("form [role=alert]").count() == 1)
    fill(org, "E2E section evening", "^My section", link=LINK, seats="1")
    send(org)
    org.wait_for_url(re.compile("created=1"), timeout=30000)
    org.get_by_role("heading", level=1).wait_for()
    url = org.url.split("?")[0]
    check("the organiser is told it waits", "Waiting for approval" in text(org) and "An admin will check it" in text(org))

    # 2. Hidden until approved
    goto(new, "/events")
    check("a waiting event is not in the list", "E2E section evening" not in text(new))
    new.goto(url)
    new.wait_for_timeout(2000)
    check("nor at its address", "E2E section evening" not in new.inner_text("body"))
    goto(new, "/admin/events")
    check("a member is sent away from the queue", "/dashboard" in new.url, new.url)

    # 3. The queue
    goto(adm, "/admin/events")
    audit(adm, "queue")
    check("the queue names the audience and shows the link", "Batch 999, Section Z (female)" in text(adm) and LINK in text(adm))
    card = decide(adm, "E2E section evening", "Reject")
    card.locator("p[id$='-note-error']").wait_for(timeout=30000)
    check("rejecting needs a reason", "Write a reason" in card.inner_text())
    decide(adm, "E2E section evening", "Approve")
    adm.get_by_text("Approved. Its audience can see it now").wait_for(timeout=30000)

    # 4. Join, wait, move up
    goto(new, "/events")
    check("the section sees it once approved", "E2E section evening" in text(new))
    audit(new, "list")
    goto(new, url)
    check("the link is hidden before joining", LINK not in new.content() and "People who are going see the online link" in text(new))
    audit(new, "event")
    new.get_by_role("button", name="Going").click()
    new.get_by_text("You are going.").first.wait_for(timeout=30000)
    check("the link shows after joining", new.locator(f'a[href="{LINK}"]').count() == 1)
    check("names are not shown to someone going", new.get_by_role("heading", name="Names").count() == 0)
    goto(adm, url)
    adm.get_by_role("button", name="Join the waiting list").click()
    adm.get_by_text("You are number 1 in the waiting list.").wait_for(timeout=30000)
    goto(new, url)
    new.get_by_role("button", name="I cannot go").click()
    new.get_by_text("You are no longer on the list.").wait_for(timeout=30000)
    goto(adm, url)
    check("the next in line moves up", "You are going." in text(adm))
    goto(adm, "/notifications")
    check("and is told", "A seat opened up" in text(adm))
    goto(new, "/notifications")
    check("the section heard of the new event", "new event for your batch or section" in text(new))

    # 5. Change and cancel
    goto(org, url)
    check("the organiser sees the name", org.get_by_role("heading", name="Names").count() == 1 and "Tmp Mentor" in text(org))
    org.get_by_text("Change the time, place or seats").click()
    org.get_by_label(re.compile("^Place")).fill("Auditorium")
    audit(org, "manage")
    org.get_by_role("button", name="Save changes").click()
    org.wait_for_url(re.compile("changed=1"), timeout=30000)
    org.wait_for_timeout(1000)
    check("the new place is shown", "Auditorium" in text(org))
    goto(adm, "/notifications")
    check("those going hear of the change", "new time or place" in text(adm))
    goto(org, url)
    org.get_by_text("Cancel this event").click()
    org.get_by_role("button", name="Yes, cancel this event").click()
    org.wait_for_url(re.compile("cancelled=1"), timeout=30000)
    goto(new, url)
    check("its audience sees that it is cancelled", "This event was cancelled." in text(new))
    check("and cannot join", new.get_by_role("button", name="Going").count() == 0)

    # 6. Rejected, and sent again
    goto(org, "/events/new")
    fill(org, "E2E batch walk", "^My batch")
    send(org)
    org.wait_for_url(re.compile("created=1"), timeout=30000)
    second = org.url.split("?")[0]
    decide(adm, "E2E batch walk", "Reject", "The date is an exam day.")
    adm.get_by_text("Rejected. The organiser can read your reason.").wait_for(timeout=30000)
    goto(org, second)
    check("the organiser reads the reason", "The date is an exam day." in text(org))
    audit(org, "rejected")
    org.get_by_role("link", name="Use these details again").click()
    org.wait_for_url(re.compile("/events/new"), timeout=30000)
    org.get_by_label("Title").wait_for()
    check("the details are filled in again", org.get_by_label("Title").input_value() == "E2E batch walk")

    # 7. An admin's workshop is published at once and shows on Mentoring and Home
    goto(adm, "/events/new")
    adm.get_by_label("Workshop").check()
    fill(adm, "E2E workshop", "^My batch")
    adm.get_by_label("Topic").fill("Testing")
    adm.get_by_label("Speaker").fill("Tmp Mentor")
    send(adm, "Publish")
    adm.wait_for_url(re.compile("created=1"), timeout=30000)
    adm.get_by_role("heading", level=1).wait_for()
    check("an admin's event is published at once", "Published." in text(adm))
    goto(new, "/sessions")
    check("Mentoring lists the workshop", "E2E workshop" in text(new))
    audit(new, "mentoring")
    goto(new, "/dashboard")
    check("Home lists it and links to all events", "E2E workshop" in text(new) and new.get_by_role("link", name="All events").count() == 1)
    audit(new, "home")

    check("no page errors", not errors, "; ".join(errors)[:300])
    browser.close()

print(f"\n{len(failed)} failed")
sys.exit(1 if failed else 0)
```

- [ ] **Step 4: Run them**

Start `npm run dev` with `preview_start`. Take the password from `.env.e2e.local` without printing it. In this order, each with the SQL blocks around it:

1. `python e2e/events.py`, expected 0 failed. Look at every `events-*.png` before calling it done.
2. The last seat. After the "before" block, create the event and read its id:

```sql
insert into public.events (organiser_id, type, title, description, starts_at, ends_at, place, online, seats, audience, department, batch, status, approved_at)
values ('e2ef4000-0000-4000-8000-000000000003', 'other', 'E2E last seat', 'One seat, asked for by two members at once.',
        now() + interval '3 days', now() + interval '74 hours', 'Nowhere', false, 1, 'batch', 'CSE', '999', 'approved', now())
returning id;
```

   then `EVENT_ID=... node scripts/events-last-seat.mjs`. Expected: "20 rounds, 0 wrong", and both members first at least once. If one member is always first, the two calls are not really overlapping: say so in the evidence.
3. `python e2e/names.py` with `NAMES_EMAIL=tmp-forms-2@example.com`, expected 0 failed.
4. `python e2e/forms.py main` with its own blocks, because Home and Mentoring changed.

`e2e/notifications.py` is not run: it needs three older accounts with passwords that are not among the lasting ones (D-059). `events.py` reads the new notifications on screen and file 007 covers the rest. Say so in the evidence.

Finish with the "after" block and confirm that no `e2ef4000-` account is an admin, has an event or is in batch 999.

- [ ] **Step 5: Add the made-up events to the hosted database**

The spec's approval covers this. Run `demo_events.sql` through `execute_sql`. Expected: six rows; the third is full (8 of 8) with three waiting; the batch and section events hold whoever is in those groups, which may be nobody. Open `/events` as `tmp-forms-2` and look at it on a phone width and at 1280 px.

- [ ] **Step 6: Commit**

```powershell
git add supabase/demo e2e scripts
git commit -m "Check events in the browser; add made-up events for testers (D-061)"
```

---

### Task 7: Release and records

**Files:**
- Create: `docs/evidence/2026-12-04_events_checks.txt` (use the real date)
- Modify: `docs/plan/Build_State.md`, `docs/plan/Decision_Log.md`, `docs/plan/Dev_Journal.md`, `docs/plan/Requirements.md`, `docs/plan/IIUC_Connect_Master_File_v2.md`, the spec's status line

- [ ] **Step 1: Everything green on the branch**

Run: `npm run lint; npm run typecheck; npm test; npm run build`, push, and read both CI jobs. Run files 016, 014 and 007 on the hosted database through `execute_sql` in their rolled-back transactions. Run the security advisor.

- [ ] **Step 2: Review the branch**

Read `git diff main` once from the top against the spec, with two questions: can anyone outside a section learn anything about its event, and can an approved event be turned into another?

- [ ] **Step 3: Release**

The database part is already in place and additive, so the order is simple.

```powershell
git checkout main
git pull --ff-only
git merge --no-ff sprint-events -m "Merge sprint-events: events and workshops (D-061)"
git push
```

Wait until the live site serves the new `/help` wording ("Who can create an event?"), then read CI on `main`. Do not type a password on the live site; the signed-in pages were checked on localhost against the same database.

- [ ] **Step 4: The scheduled jobs really run**

```sql
select j.jobname, d.status, d.return_message, d.start_time
  from cron.job_run_details d join cron.job j on j.jobid = d.jobid
 where j.jobname in ('expire-events', 'remind-events') order by d.start_time desc limit 6;
```

Expected: `succeeded` for both within the hour. If the hour has not passed, report it as not seen yet.

- [ ] **Step 5: Write the records**

- Evidence file: the commands and their real output, the advisor before and after, the last-seat result, departures from the spec, and what was not tested (a real phone, real emails, a large event).
- `Decision_Log.md` D-061 "Built"; `Requirements.md`: replace R-EVT-01 with one requirement each for creating, approval, audience, seats and the waiting list, and the link and names, mapped to file 016 and `e2e/events.py`; R-MEN gains the workshop list on Mentoring.
- `Build_State.md`: latest migration, test counts, "Next: user testing with the kit in `docs/uat/`"; `Dev_Journal.md`: what went wrong and how it was found; Master File row; spec status.

```powershell
git add docs
git commit -m "Record the events release (D-061)"
git push
```

- [ ] **Step 6: Tell the owner**

What was built, what was and was not tested, that admins must look at Home for waiting events because nothing alerts them, and that the next step is user testing before more features.
