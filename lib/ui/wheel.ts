/** Chrome and Firefox report one line of wheel travel as about this many pixels. */
const LINE = 40;
/** A mouse wheel moves in steps at least this large; a trackpad sends a stream of smaller ones. */
const NOTCH = 40;

/** A wheel event's distance in pixels, whichever unit the browser used (`deltaMode`). */
export function wheelPixels(delta: number, mode: number, pageHeight: number) {
  return mode === 1 ? delta * LINE : mode === 2 ? delta * pageHeight : delta;
}

export function isNotch(pixels: number) {
  return Math.abs(pixels) >= NOTCH;
}
