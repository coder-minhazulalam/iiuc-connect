import { describe, expect, it } from "vitest";

import { decisionSchema } from "./decision";

const requestId = "d4000000-0000-4000-8000-000000000063";

describe("decisionSchema", () => {
  it("refuses an approval that was not confirmed", () => {
    const result = decisionSchema.safeParse({ requestId, decision: "approve", notes: "", confirmed: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/confirm/i);
  });

  it("accepts a confirmed approval", () => {
    expect(decisionSchema.safeParse({ requestId, decision: "approve", notes: "", confirmed: "yes" }).success).toBe(true);
  });

  it("rejects with a reason without needing the confirmation", () => {
    expect(decisionSchema.safeParse({ requestId, decision: "reject", notes: "Too blurry.", confirmed: "" }).success).toBe(true);
  });

  it("still requires the reason when rejecting", () => {
    const result = decisionSchema.safeParse({ requestId, decision: "reject", notes: "  ", confirmed: "" });
    expect(result.error?.issues[0]?.message).toMatch(/reason/i);
  });
});
