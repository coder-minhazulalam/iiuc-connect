import { describe, expect, it } from "vitest";

import { noteMessage, noteSchema } from "@/lib/moderation/note";

const id = "e2ef4000-0000-4000-8000-000000000003";

describe("noteSchema", () => {
  it("trims the reason", () => {
    expect(noteSchema.parse({ id, reason: "  Sent insults.  " }).reason).toBe("Sent insults.");
  });

  it("refuses a reason the database would refuse: under 5 or over 500 characters", () => {
    expect(noteSchema.safeParse({ id, reason: "  bad  " }).success).toBe(false);
    expect(noteSchema.safeParse({ id, reason: "x".repeat(501) }).success).toBe(false);
    expect(noteSchema.safeParse({ id, reason: "x".repeat(500) }).success).toBe(true);
  });

  it("refuses something that is not an id", () => {
    expect(noteSchema.safeParse({ id: "1", reason: "Sent insults." }).success).toBe(false);
  });
});

describe("noteMessage", () => {
  it("says what the database refused in plain words", () => {
    expect(noteMessage("already suspended")).toBe("This member is already suspended. Reload the page.");
    expect(noteMessage("not an admin")).toContain("Admins cannot be suspended");
    expect(noteMessage("already closed")).toBe("This is already closed. Reload the page.");
  });

  it("has no words for an unexpected fault, so the caller logs it", () => {
    expect(noteMessage("connection reset")).toBeUndefined();
    expect(noteMessage("toString")).toBeUndefined();
    expect(noteMessage(undefined)).toBeUndefined();
  });
});
