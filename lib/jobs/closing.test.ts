import { describe, expect, it } from "vitest";

import { addDays, dhakaToday, hasClosingPassed, takesApplications } from "@/lib/jobs/closing";

describe("dhakaToday", () => {
  it("turns over at midnight in Bangladesh, six hours before UTC does", () => {
    expect(dhakaToday(new Date("2026-12-07T17:59:00Z"))).toBe("2026-12-07");
    expect(dhakaToday(new Date("2026-12-07T18:00:00Z"))).toBe("2026-12-08");
  });
});

describe("addDays", () => {
  it("crosses months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
});

describe("closing date", () => {
  const today = "2026-12-10";

  it("is still open on the closing date itself", () => {
    expect(hasClosingPassed("2026-12-10", today)).toBe(false);
    expect(hasClosingPassed("2026-12-09", today)).toBe(true);
    expect(hasClosingPassed(null, today)).toBe(false);
  });

  it("takes applications only while active and not past the date", () => {
    expect(takesApplications({ status: "active", closes_on: null }, today)).toBe(true);
    expect(takesApplications({ status: "active", closes_on: "2026-12-10" }, today)).toBe(true);
    expect(takesApplications({ status: "active", closes_on: "2026-12-09" }, today)).toBe(false);
    expect(takesApplications({ status: "closed", closes_on: null }, today)).toBe(false);
  });
});
