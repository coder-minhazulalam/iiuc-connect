import type { ReactNode } from "react";

import { cn } from "@/lib/ui/cn";

import { Motif, type MotifName } from "./motif";
import { RisingWords } from "./rising";

/** Where each page's drawing sits against its title, so pages do not share one layout either. */
const PLACE: Partial<Record<MotifName, "beside" | "before" | "behind">> = {
  arc: "behind",
  network: "beside",
  check: "beside",
  ripple: "before",
  ring: "before",
};

/** The one h1 of a page, with an optional description, drawing and main actions. */
export function PageHeader({
  title,
  description,
  actions,
  motif,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  motif?: MotifName;
}) {
  const place = motif ? (PLACE[motif] ?? "below") : undefined;
  const heading = (
    <h1 className="text-4xl leading-[1.05] font-extrabold text-ink sm:text-[3.25rem]">
      <RisingWords text={title} />
    </h1>
  );

  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className={cn("min-w-0", place === "behind" && "relative isolate")}>
        {motif && place === "behind" ? (
          <Motif name={motif} className="pointer-events-none absolute -top-9 left-0 -z-10 opacity-60" />
        ) : null}
        {motif && (place === "beside" || place === "before") ? (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {place === "before" ? <Motif name={motif} /> : null}
            {heading}
            {place === "beside" ? <Motif name={motif} /> : null}
          </div>
        ) : (
          heading
        )}
        {motif && place === "below" ? <Motif name={motif} className="mt-3" /> : null}
        {description ? <p className="mt-2 max-w-prose text-lg text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}
