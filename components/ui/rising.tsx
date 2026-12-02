import { Fragment, type CSSProperties } from "react";

import { cn } from "@/lib/ui/cn";

/**
 * Text that rises word by word from behind a mask when it appears (D-050). Plain CSS, so it works
 * in server components; the words and the spaces between them are real text.
 */
export function RisingWords({ text }: { text: string }) {
  return (
    <span className="rise-words">
      {text.split(" ").map((word, i) => (
        <Fragment key={`${word}-${i}`}>
          {i > 0 ? " " : null}
          <span className="w">
            <span style={{ "--i": Math.min(i, 8) } as CSSProperties}>{word}</span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}

const PATH = "M4 12 C34 -2 58 24 92 12 S138 2 164 12";

/** A short route that draws itself once, a dot riding its end: the landing page's motif. */
export function RouteMark({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("route-mark", className)}>
      <svg viewBox="0 0 168 24" width="168" height="24" focusable="false">
        <path className="track" d={PATH} />
        <path className="fill" d={PATH} pathLength={1} />
      </svg>
      <span className="route-mark-dot" />
    </span>
  );
}
