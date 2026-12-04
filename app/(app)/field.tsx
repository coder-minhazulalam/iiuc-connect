import type { ReactNode } from "react";

import { cn } from "@/lib/ui/cn";

/** aria wiring shared by every input: points at the hint and any error. */
export function aria(id: string, error: string | undefined, hasHint: boolean) {
  const described = [error ? `${id}-error` : null, hasHint ? `${id}-hint` : null]
    .filter(Boolean)
    .join(" ");
  return {
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": described || undefined,
  };
}

/** Only for the eye: say it in the label or in the section's note too. */
export const optionalTag = (
  <span aria-hidden="true" className="text-sm text-muted">
    Optional
  </span>
);

/** A label, its control, and the hint and error text tied to it. */
export function Field({
  id,
  label,
  hint,
  error,
  className,
  hintBelow = false,
  hintHidden = false,
  optional = false,
  aside,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  className?: string;
  /** For a row where only some fields have a hint: below, so the labels stay level too. */
  hintBelow?: boolean;
  /** For a hint already shown elsewhere, such as beside the section: read out, not drawn. */
  hintHidden?: boolean;
  /** Shows the "Optional" tag; the label itself still reads "... (optional)". */
  optional?: boolean;
  /** Sits at the far end of the label's row, outside the label, such as a character count. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const note = hint ? (
    <p id={`${id}-hint`} className={hintHidden ? "sr-only" : cn("text-sm text-muted", !hintBelow && "-mt-1")}>
      {hint}
    </p>
  ) : null;

  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-bold">
          {label}
          {optional ? <span className="sr-only"> (optional)</span> : null}
        </label>
        {optional ? optionalTag : null}
        {aside}
      </div>
      {/* Under the label, not under the control, so controls that share a row stay level. */}
      {hintBelow ? null : note}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
      {hintBelow ? note : null}
    </div>
  );
}
