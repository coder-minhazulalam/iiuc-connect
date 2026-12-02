import { cn } from "@/lib/ui/cn";

/**
 * The landing page's night sky behind every other page (D-050): a slowly drifting dot grid and two
 * wandering glows. CSS only, transform only, behind the content and hidden from assistive
 * technology. The parent needs `relative isolate`. `contained` keeps it inside that parent instead
 * of fixing it to the screen.
 */
export function Ambient({ contained = false }: { contained?: boolean }) {
  return (
    <div aria-hidden="true" className={cn("ambient", contained && "ambient-contained")}>
      <div className="ambient-dots" />
      <div className="ambient-glow ambient-glow-a" />
      <div className="ambient-glow ambient-glow-b" />
    </div>
  );
}
