import { Scene } from "@/components/motion/primitives";

/**
 * Each shape lists the lines drawn through one 200px gap. A dot rides the end of every line, so each
 * path is given once and used for both.
 */
const SHAPES = {
  /* The first gap: one S curve out of the globe. */
  curve: ["M100 0 C100 70 170 70 170 100 C170 140 100 130 100 200"],
  /* Swings the other way, ties a loop and finishes as a tick: the check on every member. */
  tick: ["M100 0 C100 50 30 40 30 92 C30 138 86 134 82 106 C78 82 42 100 54 128 L92 172 L170 84"],
  /* Three routes meeting in one place. */
  merge: [
    "M-20 8 C60 20 100 90 100 188",
    "M100 0 C100 60 100 120 100 188",
    "M220 8 C140 20 100 90 100 188",
  ],
  /* Squared turns, for the reading pages: right then down, and its mirror. */
  right: ["M40 0 V74 Q40 100 66 100 H134 Q160 100 160 126 V200"],
  left: ["M160 0 V74 Q160 100 134 100 H66 Q40 100 40 126 V200"],
} as const;

export type RouteShape = keyof typeof SHAPES;

/**
 * The route between two sections. As the gap scrolls past, the line draws down a dashed track and a
 * glowing dot rides its end into the next section: the globe's idea of places joined by routes,
 * carried down the page, in a different shape at each gap. Decorative; hidden from assistive technology.
 */
export function RouteLink({ shape = "curve" }: { shape?: RouteShape }) {
  return (
    <Scene as="div" aria-hidden="true" className={`route-link route-link-${shape}`}>
      <svg viewBox="0 0 200 200" width="200" height="200" focusable="false">
        {SHAPES[shape].map((d) => (
          <g key={d}>
            <path className="track" d={d} />
            <path className="fill" d={d} pathLength={1} />
          </g>
        ))}
      </svg>
      {SHAPES[shape].map((d) => (
        <span key={d} className="route-link-dot" style={{ offsetPath: `path("${d}")` }} />
      ))}
    </Scene>
  );
}
