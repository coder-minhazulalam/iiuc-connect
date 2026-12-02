/** How fast a scroll-driven value catches up: about 95% of the way in half a second. */
const RATE = 6;
/** A gap this small cannot be seen, so the value lands on its target and the loop can stop. */
const SETTLED = 0.0005;

/**
 * One frame of easing a value toward its target, `dt` seconds long (0 to 1 unless `rate` and
 * `settled` say otherwise). A mouse wheel moves the page in jumps of about 100px (all at once when
 * the OS has animation effects off), so anything mapped straight to the scroll position gets only a
 * few frames; easing fills in the ones between.
 */
export function approach(current: number, target: number, dt: number, rate = RATE, settled = SETTLED) {
  const next = target + (current - target) * Math.exp(-rate * dt);
  return Math.abs(target - next) < settled ? target : next;
}
