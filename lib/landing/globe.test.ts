import { describe, expect, it } from "vitest";

import { dragView, landDots, placement, point, projector } from "./globe";

const view = { lon: 70, lat: 0, tilt: 35 };
const centre = point(70, 0);

describe("globe", () => {
  it("puts the view centre in the middle, facing the reader", () => {
    const q = projector(view)(centre);
    expect(q.ux).toBeCloseTo(0);
    expect(q.uy).toBeCloseTo(0);
    expect(q.z).toBeCloseTo(1);
  });

  it("spins from top left to bottom right as longitude falls", () => {
    const q = projector({ ...view, lon: 60 })(centre);
    expect(q.ux).toBeGreaterThan(0);
    expect(q.uy).toBeLessThan(0);
  });

  it("follows the pointer and keeps the tilt", () => {
    const dragged = dragView(view, 0.2, 0);
    const q = projector(dragged)(centre);
    expect(q.ux).toBeGreaterThan(0);
    expect(dragged.tilt).toBe(35);
  });

  it("stops the poles from being dragged into view", () => {
    expect(dragView(view, 0, 50).lat).toBe(-35);
    expect(dragView(view, 0, -50).lat).toBe(45);
  });

  it("draws land, not a full sphere", () => {
    const dots = landDots();
    expect(dots.length).toBeGreaterThan(1000);
    expect(dots.length).toBeLessThan(5000);
  });

  it("keeps the settled globe below the navbar and the hero globe centred", () => {
    for (const [w, h] of [[1440, 820], [1920, 920], [1024, 768], [768, 1024], [375, 812]] as const) {
      const { hero, section } = placement(w, h);
      expect(section.y - section.r).toBeGreaterThan(149.99);
      expect(hero.x).toBe(w / 2);
      expect(hero.y).toBe(h * 0.55);
    }
  });

  it("starts centred and ends towards the bottom right at every screen size", () => {
    for (const [w, h] of [[1440, 820], [1024, 768], [768, 1024], [375, 812]] as const) {
      const { hero, section } = placement(w, h);
      expect(hero.x).toBe(w / 2);
      expect(section.x).toBeGreaterThan(w / 2);
      expect(section.y).toBeGreaterThan(h / 2);
    }
  });
});
