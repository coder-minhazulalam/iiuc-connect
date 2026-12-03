import { describe, expect, it } from "vitest";

import { audienceFilter } from "./audience";

describe("audienceFilter", () => {
  it("gives everyone the community", () => {
    expect(audienceFilter(null)).toBe("audience.eq.community");
    expect(audienceFilter({ batch: null, section_letter: null, section_gender: null })).toBe("audience.eq.community");
  });
  it("adds the member's batch and section", () => {
    expect(audienceFilter({ batch: "55", section_letter: "D", section_gender: "F" })).toBe(
      "audience.eq.community,and(audience.eq.batch,batch.eq.55),and(audience.eq.section,batch.eq.55,section_letter.eq.D,section_gender.eq.F)",
    );
  });
  it("leaves the section out while it waits", () => {
    expect(audienceFilter({ batch: "55", section_letter: null, section_gender: null })).toBe(
      "audience.eq.community,and(audience.eq.batch,batch.eq.55)",
    );
  });
  it("never puts an odd value in the filter", () => {
    expect(audienceFilter({ batch: "55),id.gt.0", section_letter: "D", section_gender: "F" })).toBe("audience.eq.community");
  });
});
