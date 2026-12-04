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
