import { describe, expect, it } from "vitest";

import { approach } from "@/lib/ui/approach";

const FRAME = 1 / 60;

describe("approach", () => {
  it("spreads one mouse-wheel jump over many frames", () => {
    let value = 0;
    let frames = 0;
    let largest = 0;
    while (value !== 0.3) {
      const next = approach(value, 0.3, FRAME);
      largest = Math.max(largest, next - value);
      value = next;
      frames += 1;
      expect(frames).toBeLessThan(200);
    }
    expect(frames).toBeGreaterThan(20);
    expect(largest).toBeLessThan(0.3 * 0.12);
  });

  it("works in both directions without overshooting", () => {
    const down = approach(1, 0, FRAME);
    expect(down).toBeLessThan(1);
    expect(down).toBeGreaterThan(0);
  });

  it("covers the same ground at 60 and 120 frames a second", () => {
    const at60 = approach(0, 1, FRAME);
    const at120 = approach(approach(0, 1, FRAME / 2), 1, FRAME / 2);
    expect(at120).toBeCloseTo(at60, 10);
  });

  it("lands exactly on the target once the gap cannot be seen", () => {
    expect(approach(0.4999, 0.5, FRAME)).toBe(0.5);
  });
});
