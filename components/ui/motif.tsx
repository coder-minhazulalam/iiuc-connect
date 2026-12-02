import type { CSSProperties } from "react";

import { cn } from "@/lib/ui/cn";

/**
 * One small drawing per kind of page, saying what the page is for (D-051). Each plays once and then
 * holds still; at most one is on a screen. All are decorative and hidden from assistive technology.
 */
export type MotifName =
  | "arc"
  | "network"
  | "stairs"
  | "meet"
  | "ripple"
  | "ring"
  | "underline"
  | "check"
  | "shield"
  | "bubble"
  | "broken"
  | "orbit";

const delay = (ms: number) => ({ animationDelay: `${ms}ms` }) satisfies CSSProperties;

/** A line that draws itself; with a track, its dashed route shows first. */
function Line({ d, at = 300, track = false }: { d: string; at?: number; track?: boolean }) {
  return (
    <>
      {track ? <path className="m-track" d={d} /> : null}
      <path className="m-line" d={d} pathLength={1} style={delay(at)} />
    </>
  );
}

/** A dot that travels a path. The path is given once here and once to the line, from one constant. */
function Rider({ d, at = 300, to = 100 }: { d: string; at?: number; to?: number }) {
  return (
    <span
      className="m-rider"
      style={{ offsetPath: `path("${d}")`, offsetDistance: `${to}%`, ...delay(at) }}
    />
  );
}

function Node({ x, y, r = 4, at }: { x: number; y: number; r?: number; at: number }) {
  return <circle className="m-node" cx={x} cy={y} r={r} style={delay(at)} />;
}

const ARC = "M8 84 C8 34 62 8 130 8 C198 8 252 34 252 84";
const STAIRS = "M4 28 H36 V21 H72 V14 H108 V7 H156";
const MEET_LEFT = "M4 12 C40 -2 70 26 104 12";
const MEET_RIGHT = "M216 12 C180 26 150 -2 116 12";
const BROKEN = "M4 16 H96";
/* Tilted ellipses; each pair of end points lies on the long axis, or SVG draws a different one. */
const ORBIT = "M15.4 84.3 a88 32 -16 1 0 169.2 -48.6 a88 32 -16 1 0 -169.2 48.6";
const ORBIT_BACK = "M29.4 22.4 a80 34 28 1 0 141.2 75.2 a80 34 28 1 0 -141.2 -75.2";

const drawings: Record<MotifName, { width: number; height: number; body: React.ReactNode; dots?: React.ReactNode }> = {
  /* A sun rising: the start of a day on the dashboard. */
  arc: { width: 260, height: 90, body: <Line d={ARC} track />, dots: <Rider d={ARC} to={64} /> },
  /* People appearing and linking up: the directory. */
  network: {
    width: 124,
    height: 76,
    body: (
      <>
        <Line d="M10 58 L40 18" at={450} />
        <Line d="M40 18 L66 52" at={650} />
        <Line d="M66 52 L98 14" at={850} />
        <Line d="M66 52 L114 62" at={950} />
        <Line d="M10 58 L66 52" at={1050} />
        <Node x={10} y={58} r={5} at={200} />
        <Node x={40} y={18} r={4} at={400} />
        <Node x={66} y={52} r={7} at={600} />
        <Node x={98} y={14} r={4} at={900} />
        <Node x={114} y={62} r={5} at={1100} />
      </>
    ),
  },
  /* A career climbing: jobs. */
  stairs: {
    width: 168,
    height: 32,
    body: (
      <>
        <Line d={STAIRS} track />
        <Line d="M148 1 L157 7 L148 13" at={1500} />
      </>
    ),
    dots: <Rider d={STAIRS} />,
  },
  /* Two people arriving at the same time: sessions. */
  meet: {
    width: 220,
    height: 24,
    body: (
      <>
        <Line d={MEET_LEFT} track />
        <Line d={MEET_RIGHT} track />
        <circle className="m-ripple" cx={110} cy={12} r={9} style={delay(1500)} />
      </>
    ),
    dots: (
      <>
        <Rider d={MEET_LEFT} />
        <Rider d={MEET_RIGHT} />
      </>
    ),
  },
  /* News spreading from one point: notifications. */
  ripple: {
    width: 48,
    height: 48,
    body: (
      <>
        <circle className="m-ripple" cx={24} cy={24} r={10} style={delay(300)} />
        <circle className="m-ripple" cx={24} cy={24} r={16} style={delay(550)} />
        <circle className="m-ripple" cx={24} cy={24} r={22} style={delay(800)} />
        <Node x={24} y={24} r={5} at={150} />
      </>
    ),
  },
  /* A ring closing around one person: your profile. */
  ring: {
    width: 48,
    height: 48,
    body: (
      <>
        <circle className="m-track" cx={24} cy={24} r={20} />
        <path className="m-line m-thick" d="M24 4 a20 20 0 1 1 -0.01 0" pathLength={1} style={delay(300)} />
        <Node x={24} y={24} r={7} at={1300} />
      </>
    ),
  },
  /* A name underlined from the far end, closing in a ring: a member's page. */
  underline: {
    width: 220,
    height: 24,
    body: (
      <>
        <Line d="M216 8 C170 20 90 2 30 12" at={400} />
        <path className="m-line" d="M30 12 a9 9 0 1 0 -18 0 a9 9 0 1 0 18 0" pathLength={1} style={delay(1500)} />
        <Node x={21} y={12} r={3.5} at={2100} />
      </>
    ),
  },
  /* A check being made: the admin queue. */
  check: {
    width: 64,
    height: 40,
    body: <path className="m-line m-heavy" d="M6 22 L22 35 L58 5" pathLength={1} style={delay(500)} />,
  },
  /* A shield closing over a tick: privacy. */
  shield: {
    width: 46,
    height: 54,
    body: (
      <>
        <Line d="M23 3 L43 11 V26 C43 39 35 47 23 51 C11 47 3 39 3 26 V11 Z" />
        <Line d="M14 27 L21 34 L33 20" at={1400} />
      </>
    ),
  },
  /* A question being answered: help. */
  bubble: {
    width: 60,
    height: 50,
    body: (
      <>
        <Line d="M14 4 H46 Q56 4 56 14 V26 Q56 36 46 36 H26 L14 46 V36 Q4 36 4 26 V14 Q4 4 14 4 Z" />
        <Node x={19} y={20} r={3} at={1300} />
        <Node x={30} y={20} r={3} at={1500} />
        <Node x={41} y={20} r={3} at={1700} />
      </>
    ),
  },
  /* A route that stops short of the other side: page not found. */
  broken: {
    width: 220,
    height: 32,
    body: (
      <>
        <Line d={BROKEN} />
        <path className="m-track" d="M130 16 H216" />
        <path className="m-line m-crack" d="M104 8 L112 16 L106 24" pathLength={1} style={delay(1500)} />
      </>
    ),
    dots: (
      <span className="m-stumble">
        <Rider d={BROKEN} />
      </span>
    ),
  },
  /* Circles of people around one place: the sign-in pages. */
  orbit: {
    width: 200,
    height: 120,
    body: (
      <>
        <Line d={ORBIT} at={200} />
        <path className="m-line m-faint" d={ORBIT_BACK} pathLength={1} style={delay(700)} />
        <Node x={100} y={60} r={9} at={150} />
        <Node x={170.6} y={97.6} r={4} at={1900} />
        <Node x={29.4} y={22.4} r={4} at={1600} />
      </>
    ),
    dots: <Rider d={ORBIT} at={500} to={62} />,
  },
};

export function Motif({ name, className }: { name: MotifName; className?: string }) {
  const { width, height, body, dots } = drawings[name];
  return (
    <span aria-hidden="true" className={cn("motif", `motif-${name}`, className)} style={{ width, height }}>
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} focusable="false">
        {body}
      </svg>
      {dots}
    </span>
  );
}
