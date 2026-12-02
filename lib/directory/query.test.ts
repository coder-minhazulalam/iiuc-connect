import { describe, expect, it } from "vitest";

import {
  dbFilters,
  directoryHref,
  MAX_PAGE,
  NO_FILTERS,
  parseFilters,
  parsePage,
  parseWho,
} from "@/lib/directory/query";

describe("parsePage", () => {
  it.each([
    ["1", 1],
    ["3", 3],
    [undefined, 1],
    ["0", 1],
    ["-4", 1],
    ["2.5", 1],
    ["abc", 1],
    [["2", "3"], 1],
    [String(MAX_PAGE + 1), MAX_PAGE],
  ])("reads %j as page %i", (input, expected) => {
    expect(parsePage(input)).toBe(expected);
  });
});

describe("parseWho", () => {
  it("accepts the two filters and ignores anything else", () => {
    expect(parseWho("student")).toBe("student");
    expect(parseWho("alumni")).toBe("alumni");
    expect(parseWho("everyone")).toBeNull();
    expect(parseWho(undefined)).toBeNull();
    expect(parseWho(["student"])).toBeNull();
  });
});

describe("parseFilters", () => {
  it("reads the filters from the address, trimmed", () => {
    expect(
      parseFilters({ department: " CSE ", batch: "45", year: "2020", location: "Dhaka", industry: "Banking", mentoring: "1" }),
    ).toEqual({ department: "CSE", batch: "45", year: "2020", location: "Dhaka", industry: "Banking", mentoring: true });
  });

  it("ignores repeated values, bad years and anything else", () => {
    expect(parseFilters({ department: ["a", "b"], year: "20x0", mentoring: "yes", other: "x" })).toEqual(NO_FILTERS);
    expect(parseFilters({ year: "1800" })).toEqual(NO_FILTERS);
  });

  it("cuts an overlong value", () => {
    expect(parseFilters({ location: "x".repeat(500) }).location).toHaveLength(120);
  });
});

describe("dbFilters", () => {
  it("is null when nothing is chosen, so the search runs as before", () => {
    expect(dbFilters(NO_FILTERS)).toBeNull();
  });

  it("sends only what is chosen", () => {
    expect(dbFilters({ ...NO_FILTERS, batch: "45", mentoring: true })).toEqual({ batch: "45", mentoring: "true" });
  });
});

describe("directoryHref", () => {
  it("is the plain page when nothing is chosen", () => {
    expect(directoryHref({ q: "  ", who: null, filters: NO_FILTERS })).toBe("/directory");
  });

  it("keeps the search, the pill, the filters and the page", () => {
    expect(
      directoryHref({ q: " python ", who: "alumni", filters: { ...NO_FILTERS, location: "Dhaka", mentoring: true }, page: 3 }),
    ).toBe("/directory?q=python&who=alumni&location=Dhaka&mentoring=1&page=3");
  });
});
