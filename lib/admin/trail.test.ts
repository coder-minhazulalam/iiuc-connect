import { describe, expect, it } from "vitest";

import {
  decisionLine,
  eventLine,
  formatPosition,
  olderThan,
  parsePosition,
  STATUS_LOG_FILTER,
  parseView,
  recordHref,
  sectionLine,
  statusLine,
  suspensionLine,
  takePage,
} from "./trail";

const AT = "2026-12-05T10:11:12.123456+00:00";
const ID = "e2ef4000-0000-4000-8000-000000000001";
const ADMIN = "e2ef4000-0000-4000-8000-0000000000ff";
const named = (full_name: string) => ({ full_name });

describe("parseView", () => {
  it("opens on decisions, also for something made up", () => {
    expect(parseView(undefined)).toBe("decisions");
    expect(parseView("everything")).toBe("decisions");
    expect(parseView("toString")).toBe("decisions");
    expect(parseView(["status", "events"])).toBe("decisions");
  });

  it("takes each view", () => {
    for (const view of ["decisions", "status", "suspensions", "sections", "events"]) expect(parseView(view)).toBe(view);
  });
});

describe("the place in a long list", () => {
  it("keeps the microseconds through a round trip", () => {
    expect(parsePosition(formatPosition({ at: AT, id: ID }))).toEqual({ at: AT, id: ID });
    expect(parsePosition(formatPosition({ at: AT, id: "42" }))).toEqual({ at: AT, id: "42" });
  });

  it("refuses anything that could change the filter", () => {
    for (const bad of [
      undefined,
      "",
      ID,
      `${AT}~`,
      `~${ID}`,
      `yesterday~${ID}`,
      `${AT}~1),id.gt.(0`,
      `${AT}",created_at.gt."2000~${ID}`,
      `${AT}~${ID}~again`,
      [`${AT}~${ID}`],
    ]) {
      expect(parsePosition(bad), String(bad)).toBeNull();
    }
  });

  it("ignores a place that does not fit the view or the calendar", () => {
    expect(parsePosition(`${AT}~42`, "decisions")).toBeNull();
    expect(parsePosition(`${AT}~${ID}`, "suspensions")).toBeNull();
    expect(parsePosition(`${AT}~42`, "suspensions")).toEqual({ at: AT, id: "42" });
    expect(parsePosition(`${AT}~${ID}`, "events")).toEqual({ at: AT, id: ID });
    expect(parsePosition(`2026-02-31T10:00:00Z~${ID}`)).toBeNull();
  });

  it("asks for older rows, and for the rest of those with the same time", () => {
    expect(olderThan("decided_at", { at: AT, id: ID })).toBe(
      `decided_at.lt."${AT}",and(decided_at.eq."${AT}",id.lt."${ID}")`,
    );
  });

  it("shows a page and says where the next one starts", () => {
    const rows = [3, 2, 1].map((n) => ({ id: n, created_at: AT }));
    const key = (r: (typeof rows)[number]) => ({ at: r.created_at, id: String(r.id) });
    expect(takePage(rows, 2, key)).toEqual({ rows: rows.slice(0, 2), older: `${AT}~2` });
    expect(takePage(rows, 3, key)).toEqual({ rows, older: null });
    expect(takePage([], 3, key)).toEqual({ rows: [], older: null });
  });

  it("makes addresses that survive the plus in a time", () => {
    expect(recordHref("decisions")).toBe("/admin/audit");
    expect(recordHref("sections")).toBe("/admin/audit?view=sections");
    const href = recordHref("status", `${AT}~${ID}`);
    expect(new URL(href, "http://x").searchParams.get("before")).toBe(`${AT}~${ID}`);
  });
});

describe("the status log", () => {
  it("leaves out confirmations and every row that a setup script wrote", () => {
    for (const ref of ["auth:email_confirmed", "demo", "e2e", "e2e reset", "uat"]) {
      expect(STATUS_LOG_FILTER).toContain(`"${ref}"`);
    }
  });
});

describe("decisionLine", () => {
  const row = {
    id: ID,
    decided_at: AT,
    status: "approved",
    claimed_affiliation: "alumni",
    claimed_batch: "45",
    claimed_graduation_year: 2024,
    review_notes: null,
    user_id: ID,
    reviewer_id: ADMIN,
    member: named("Rahim Uddin"),
    reviewer: named("Ada Admin"),
  } as const;

  it("says who was approved as what, by whom", () => {
    expect(decisionLine(row)).toEqual({
      id: ID,
      at: AT,
      title: "Rahim Uddin: approved as a graduate",
      memberId: ID,
      details: ["Claimed: graduate of 2024, batch 45", "By Ada Admin"],
      note: null,
    });
  });

  it("keeps the note of a refusal", () => {
    const line = decisionLine({
      ...row,
      status: "rejected",
      claimed_affiliation: "student",
      claimed_graduation_year: null,
      review_notes: "The card is not readable.",
    });
    expect(line.title).toBe("Rahim Uddin: refused as a student");
    expect(line.details[0]).toBe("Claimed: student, batch 45");
    expect(line.note).toBe("The card is not readable.");
  });

  it("names nobody who has left", () => {
    const line = decisionLine({ ...row, reviewer_id: null, reviewer: null });
    expect(line.details).toContain("By an admin who has left");
  });
});

describe("statusLine", () => {
  const row = {
    id: ID,
    created_at: AT,
    from_status: "affiliation_pending",
    to_status: "verified_student",
    evidence_ref: "request:1",
    notes: null,
    user_id: ID,
    actor_id: ADMIN,
    member: named("Rahim Uddin"),
    actor: named("Ada Admin"),
  } as const;

  it.each([
    ["affiliation_pending", "verified_student", "verified as a student"],
    ["affiliation_pending", "verified_alumni", "verified as a graduate"],
    ["verified_student", "verified_alumni", "became a graduate"],
    ["verified_alumni", "trusted_member", "marked as trusted"],
    ["verified_student", "email_verified", "verification removed"],
    ["verified_student", "suspended", "suspended"],
    ["suspended", "verified_student", "suspension lifted"],
    ["email_verified", "affiliation_pending", "sent a claim"],
    ["unverified", "email_verified", "confirmed their email"],
  ] as const)("from %s to %s reads %s", (from_status, to_status, words) => {
    expect(statusLine({ ...row, from_status, to_status }).title).toBe(`Rahim Uddin: ${words}`);
  });

  it("tells a refusal from a withdrawal", () => {
    const back = { ...row, to_status: "email_verified" } as const;
    const refused = statusLine({ ...back, notes: "Wrong card." });
    expect(refused.title).toBe("Rahim Uddin: claim refused");
    expect(refused.note).toBe("Wrong card.");
    expect(refused.details).toEqual(["By Ada Admin"]);

    const own = statusLine({ ...back, actor_id: ID, actor: named("Rahim Uddin") });
    expect(own.title).toBe("Rahim Uddin: withdrew their claim");
    expect(own.details).toEqual([]);

    const closed = statusLine({ ...back, actor_id: null, actor: null });
    expect(closed.title).toBe("Rahim Uddin: claim withdrawn");
    expect(closed.details).toEqual([]);
  });

  it("points to Suspensions for who suspended, which the log does not hold", () => {
    const line = statusLine({
      ...row,
      from_status: "verified_student",
      to_status: "suspended",
      evidence_ref: "suspension:7",
      actor_id: null,
      actor: null,
    });
    expect(line.details).toEqual(["Who and why: see Suspensions"]);
  });

  it("shows a member who has left without a name or a link", () => {
    const line = statusLine({ ...row, user_id: null, member: null });
    expect(line.title).toBe("A member who has left: verified as a student");
    expect(line.memberId).toBeNull();
  });

  it("says when a name was never given", () => {
    expect(statusLine({ ...row, member: named("  ") }).title).toBe("Name not given: verified as a student");
  });
});

describe("suspensionLine", () => {
  const row = {
    id: 7,
    created_at: AT,
    action: "suspended",
    reason: "Asked applicants for money.",
    user_id: ID,
    actor_id: ADMIN,
    member: named("Rahim Uddin"),
    actor: named("Ada Admin"),
  };

  it("says what was done, by whom and why", () => {
    expect(suspensionLine(row)).toEqual({
      id: "7",
      at: AT,
      title: "Rahim Uddin: suspended",
      memberId: ID,
      details: ["By Ada Admin"],
      note: "Asked applicants for money.",
    });
    expect(suspensionLine({ ...row, action: "lifted" }).title).toBe("Rahim Uddin: suspension lifted");
  });
});

describe("sectionLine", () => {
  const row = {
    id: ID,
    created_at: AT,
    cause: "approval",
    old_batch: "45",
    new_batch: "45",
    old_section: null,
    new_section: "DM",
    reason: null,
    user_id: ID,
    actor_id: ADMIN,
    member: named("Rahim Uddin"),
    actor: named("Ada Admin"),
  } as const;

  it("says what changed and why", () => {
    const line = sectionLine(row);
    expect(line.title).toBe("Rahim Uddin: section none to DM");
    expect(line.details).toEqual(["When their claim was approved", "By Ada Admin"]);
  });

  it("says both when both changed", () => {
    const line = sectionLine({ ...row, cause: "batch_corrected", old_batch: "44", old_section: "AM", new_section: null, reason: "Typed wrongly." });
    expect(line.title).toBe("Rahim Uddin: batch 44 to 45, section AM to none");
    expect(line.details[0]).toBe("Batch corrected by an admin");
    expect(line.note).toBe("Typed wrongly.");
  });

  it("says so when neither differs", () => {
    expect(sectionLine({ ...row, old_section: "DM" }).title).toBe("Rahim Uddin: batch 45, section DM, unchanged");
  });
});

describe("eventLine", () => {
  const row = { id: ID, created_at: AT, action: "rejected", reason: "No place given.", event_id: ADMIN, event: { title: "Spring meet" } };

  it("names the event and never who decided", () => {
    expect(eventLine(row)).toEqual({
      id: ID,
      at: AT,
      title: "Spring meet: rejected",
      memberId: null,
      eventId: ADMIN,
      details: [],
      note: "No place given.",
    });
  });

  it("copes with an event it cannot read", () => {
    expect(eventLine({ ...row, event: null }).title).toBe("An event: rejected");
  });
});
