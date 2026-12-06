import type { ReactNode } from "react";

import { cn } from "@/lib/ui/cn";

import { Icon, type IconName } from "./icons";

export type Tone = "neutral" | "brand" | "accent" | "ink" | "warn" | "danger";

/** Solid for "verified" states, tinted for graduates, white outline for categories. */
const tones: Record<Tone, string> = {
  neutral: "border-transparent bg-surface-2 text-foreground",
  brand: "border-transparent bg-accent text-on-brand",
  accent: "border-brand bg-brand/15 text-brand-strong",
  ink: "border-white/35 text-foreground",
  warn: "border-warn text-warn",
  danger: "border-danger text-danger",
};

/** A short status or category label: Alumni, Verified, CSE, Full-time. */
export function Badge({
  tone = "neutral",
  icon,
  children,
}: {
  tone?: Tone;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        tones[tone],
      )}
    >
      {icon ? <Icon name={icon} className="size-3.5" /> : null}
      {children}
    </span>
  );
}

/** A skill or tag. Outlined, so it never competes with a Badge. */
export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-white/10 px-3.5 py-1.5 text-sm text-foreground">
      {children}
    </span>
  );
}
