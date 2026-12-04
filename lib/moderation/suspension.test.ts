import { describe, expect, it } from "vitest";

import { suspensionMessage, suspensionSchema } from "@/lib/moderation/suspension";

const userId = "e2ef4000-0000-4000-8000-000000000003";

describe("suspensionSchema", () => {
  it("trims the reason", () => {
    expect(suspensionSchema.parse({ userId, reason: "  Sent insults.  " }).reason).toBe("Sent insults.");
  });

  it("refuses a reason the database would refuse: under 5 or over 500 characters", () => {
    expect(suspensionSchema.safeParse({ userId, reason: "  bad  " }).success).toBe(false);
    expect(suspensionSchema.safeParse({ userId, reason: "x".repeat(501) }).success).toBe(false);
    expect(suspensionSchema.safeParse({ userId, reason: "x".repeat(500) }).success).toBe(true);
  });

  it("refuses something that is not a member's id", () => {
    expect(suspensionSchema.safeParse({ userId: "1", reason: "Sent insults." }).success).toBe(false);
  });
});

describe("suspensionMessage", () => {
  it("says what the database refused in plain words", () => {
    expect(suspensionMessage("already suspended")).toBe("This member is already suspended. Reload the page.");
    expect(suspensionMessage("not an admin")).toContain("Admins cannot be suspended");
  });

  it("has no words for an unexpected fault, so the caller logs it", () => {
    expect(suspensionMessage("connection reset")).toBeUndefined();
    expect(suspensionMessage("toString")).toBeUndefined();
    expect(suspensionMessage(undefined)).toBeUndefined();
  });
});
