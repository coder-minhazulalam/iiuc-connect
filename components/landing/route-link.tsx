import { Scene } from "@/components/motion/primitives";

const PATH = "M100 0 C100 70 170 70 170 100 C170 140 100 130 100 200";

/**
 * The route between two landing sections. As the gap scrolls past, a line draws down a dashed track
 * and a glowing dot rides its end into the next section: the globe's idea of places joined by
 * routes, carried down the page. Decorative; hidden from assistive technology.
 */
export function RouteLink() {
  return (
    <Scene as="div" aria-hidden="true" className="route-link">
      <svg viewBox="0 0 200 200" width="200" height="200" focusable="false">
        <path className="track" d={PATH} />
        <path className="fill" d={PATH} pathLength={1} />
      </svg>
      <span className="route-link-dot" />
    </Scene>
  );
}
