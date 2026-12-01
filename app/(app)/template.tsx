import type { ReactNode } from "react";

/**
 * Remounts on every navigation, so each signed-in page arrives with the short staggered entrance
 * defined by `.page-enter` (D-038). `contents` keeps the wrapper out of the layout: the page's
 * blocks stay direct children of the shell's flex column.
 */
export default function AppTemplate({ children }: { children: ReactNode }) {
  return <div className="page-enter contents">{children}</div>;
}
