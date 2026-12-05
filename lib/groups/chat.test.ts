import { describe, expect, it } from "vitest";

import { recommendBatchGroups } from "./chat";

describe("recommendBatchGroups", () => {
  it("recommends only Batch 55 Male group for a Batch 55 male student", () => {
    const groups = recommendBatchGroups("55", "male");
    expect(groups).toEqual([
      { batch: "55", gender: "male", kind: "student", title: "Batch 55 · Male Group" },
    ]);
  });

  it("recommends only Batch 48 Female Alumni group for a Batch 48 female", () => {
    const groups = recommendBatchGroups("Batch 48", "female");
    expect(groups).toEqual([
      { batch: "48", gender: "female", kind: "alumni", title: "Batch 48 · Female Group" },
    ]);
  });

  it("never suggests other batches when gender is unknown", () => {
    const groups = recommendBatchGroups("55", null);
    expect(groups.every((g) => g.batch === "55")).toBe(true);
    expect(groups).toHaveLength(2);
  });

  it("returns empty for out-of-range or missing batches", () => {
    expect(recommendBatchGroups("39", "male")).toEqual([]);
    expect(recommendBatchGroups("66", "male")).toEqual([]);
    expect(recommendBatchGroups(null, "male")).toEqual([]);
  });
});
