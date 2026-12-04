import { describe, expect, it } from "vitest";

import { REASONS, reportMessage, reportSchema, splitSnapshot } from "@/lib/moderation/report";
import { Constants } from "@/types/database.types";

const good = { kind: "job", targetId: "e2ef4000-0000-4000-8000-000000000003", reason: "spam", note: "" };

describe("reportSchema", () => {
  it("needs no words for a named reason, and stores nothing for spaces", () => {
    expect(reportSchema.parse({ ...good, note: "   " }).note).toBeUndefined();
  });

  it("needs words for something else", () => {
    const result = reportSchema.safeParse({ ...good, reason: "other", note: "   " });
    expect(result.error?.issues[0]?.path).toEqual(["note"]);
    expect(reportSchema.safeParse({ ...good, reason: "other", note: "Not a real event." }).success).toBe(true);
  });

  it("refuses no reason, an unknown thing and more than 1,000 characters", () => {
    expect(reportSchema.safeParse({ ...good, reason: null }).error?.issues[0]?.path).toEqual(["reason"]);
    expect(reportSchema.safeParse({ ...good, kind: "group" }).success).toBe(false);
    expect(reportSchema.safeParse({ ...good, note: "x".repeat(1001) }).success).toBe(false);
    expect(reportSchema.safeParse({ ...good, note: "x".repeat(1000) }).success).toBe(true);
  });

  it("offers every reason the database knows", () => {
    expect(Object.keys(REASONS).sort()).toEqual([...Constants.public.Enums.report_reason].sort());
  });
});

describe("reportMessage", () => {
  it("says what the database refused in plain words", () => {
    expect(reportMessage("already reported")).toContain("You have already reported this");
    expect(reportMessage("too many reports")).toContain("10 reports");
    expect(reportMessage("connection reset")).toBeUndefined();
    expect(reportMessage(undefined)).toBeUndefined();
  });
});

describe("splitSnapshot", () => {
  it("takes the first line as the name and the rest as the text", () => {
    expect(splitSnapshot("Engineer\nAcme\nPay first.")).toEqual({ title: "Engineer", text: "Acme\nPay first." });
    expect(splitSnapshot("Someone")).toEqual({ title: "Someone", text: "" });
    expect(splitSnapshot("")).toEqual({ title: "Name not given", text: "" });
  });
});
