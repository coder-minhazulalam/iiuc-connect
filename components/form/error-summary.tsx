"use client";

import { useEffect, useRef } from "react";

/** A field the summary can point at: the name the server reports, the control's id, its label. */
export type SummaryField = readonly [name: string, id: string, label: string];

/**
 * The one alert at the top of a long form (D-057): what went wrong, and a link to each field that
 * needs fixing. It takes focus after a failed send, so it is seen even from the bottom of the form.
 */
export function ErrorSummary({
  message,
  errors,
  fields,
}: {
  message?: string;
  errors?: Partial<Record<string, string[]>>;
  fields: readonly SummaryField[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const wrong = fields.filter(([name]) => errors?.[name]?.[0]);

  // A new reply from the server brings a new errors object, even when it says the same thing.
  useEffect(() => {
    box.current?.focus();
  }, [message, errors]);

  if (!message && wrong.length === 0) return null;

  return (
    <div
      ref={box}
      role="alert"
      tabIndex={-1}
      className="flex scroll-mt-28 flex-col gap-1 rounded-xl border border-danger px-4 py-3 text-sm leading-6 text-danger"
    >
      <p className="font-bold">{message ?? "Some details need fixing."}</p>
      {wrong.length > 0 ? (
        <ul>
          {wrong.map(([name, id, label]) => (
            <li key={name}>
              <a
                href={`#${id}`}
                className="inline-flex min-h-11 items-center text-danger"
                onClick={(event) => {
                  event.preventDefault();
                  document.getElementById(id)?.focus();
                }}
              >
                {label}: {errors?.[name]?.[0]}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
