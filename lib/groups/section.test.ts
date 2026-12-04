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
