"use client";

import { type ReactNode, useId } from "react";

/**
 * A named part of a long form (D-057, D-058): its title and one line about it, beside the fields
 * when the form's card is wide enough and above them when it is not.
 */
export function FormSection({
  title,
  note,
  group,
  children,
}: {
  title: string;
  note: string;
  /** Set when the whole section is one set of radio buttons, so the title names the set. */
  group?: boolean;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <div
      className="form-section"
      role={group ? "radiogroup" : undefined}
      aria-labelledby={group ? id : undefined}
    >
      <div className="flex flex-col gap-1">
        <h2 id={id} className="form-title">
          {title}
        </h2>
        <p className="text-sm leading-6 text-muted">{note}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
    </div>
  );
}
