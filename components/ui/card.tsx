import type { ReactNode } from "react";

import { cn } from "@/lib/ui/cn";

/**
 * A bordered panel. Elevation is declared once: a hairline at rest, and for interactive cards a
 * brighter edge, a shadow and a pointer spotlight on hover. The card itself never moves, so the
 * pointer cannot slide off it (D-038). For a clickable card put one link inside and give it
 * `text-foreground no-underline after:absolute after:inset-0` so the whole card is the target
 * (links are green by default); the card shows the focus ring.
 */
export function Card({
  as: Tag = "div",
  padded = true,
  interactive = false,
  className,
  children,
}: {
  as?: "div" | "section" | "article" | "li" | "aside";
  padded?: boolean;
  interactive?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      data-glow={interactive ? "" : undefined}
      className={cn(
        "relative rounded-2xl border border-border bg-surface",
        padded && "p-5 sm:p-6",
        interactive &&
          "glow-card transition-[box-shadow,border-color] duration-200 hover:border-white/25 hover:shadow-lift has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
