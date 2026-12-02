import { describe, expect, it } from "vitest";

import { onlyRelated } from "./related";

const meaning = { match_kind: "meaning" };
const keyword = { match_kind: "keyword" };

describe("onlyRelated", () => {
  it("is true when nothing matched the words, only the meaning", () => {
    expect(onlyRelated("zzzzqqq", 1, [meaning])).toBe(true);
  });

  it("is false when a word matched: those rows are ranked first", () => {
    expect(onlyRelated("python", 1, [keyword, meaning])).toBe(false);
  });

  it("is false for the plain list, for no rows and for the keyword fallback", () => {
    expect(onlyRelated("  ", 1, [meaning])).toBe(false);
    expect(onlyRelated("zzzzqqq", 1, [])).toBe(false);
    expect(onlyRelated("python", 1, [{}])).toBe(false);
  });

  it("does not judge a later page, which can hold only meaning rows after real matches", () => {
    expect(onlyRelated("python", 2, [meaning])).toBe(false);
  });
});
