import { describe, expect, it } from "vitest";

import { isNotch, wheelPixels } from "@/lib/ui/wheel";

describe("wheelPixels", () => {
  it("passes pixel deltas through", () => {
    expect(wheelPixels(100, 0, 800)).toBe(100);
  });

  it("turns line and page deltas into pixels", () => {
    expect(wheelPixels(3, 1, 800)).toBe(120);
    expect(wheelPixels(-1, 2, 800)).toBe(-800);
  });
});

describe("isNotch", () => {
  it("takes a mouse-wheel step, either way", () => {
    expect(isNotch(100)).toBe(true);
    expect(isNotch(-53)).toBe(true);
  });

  it("leaves the fine stream of a trackpad to the browser", () => {
    expect(isNotch(4)).toBe(false);
    expect(isNotch(-18)).toBe(false);
  });
});
