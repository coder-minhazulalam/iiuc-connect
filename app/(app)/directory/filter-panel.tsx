"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Icon } from "@/components/ui/icons";
import {
  dbFilters,
  directoryHref,
  FILTER_FIELDS,
  FILTER_LABELS,
  type FilterField,
  type Filters,
  type Who,
} from "@/lib/directory/query";

/**
 * The filters under the search box (D-055). A plain GET form whose values live in the address;
 * with script it navigates inside a transition and leaves out what was not chosen. The page body
 * is streamed, so with JavaScript off it is not shown at all (app-wide, not only here).
 */
export function FilterPanel({
  q,
  who,
  filters,
  choices,
}: {
  q: string;
  who: Who | null;
  filters: Filters;
  choices: Record<FilterField, string[]>;
}) {
  const router = useRouter();
  const [value, setValue] = useState(filters);
  const [pending, startTransition] = useTransition();
  const count = Object.keys(dbFilters(filters) ?? {}).length;

  return (
    <details className="group max-w-3xl rounded-xl border border-border bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 text-sm font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
        {count > 0 ? `Filters (${count} chosen)` : "Filters"}
        <Icon name="chevron-down" className="size-4 text-muted transition-transform duration-300 group-open:rotate-180" />
      </summary>
      <form
        action="/directory"
        method="get"
        aria-label="Filters"
        className="faq-answer flex flex-col gap-4 px-4 pb-4"
        onSubmit={(event) => {
          event.preventDefault();
          startTransition(() => router.push(directoryHref({ q, who, filters: value })));
        }}
      >
        {q.trim() ? <input type="hidden" name="q" value={q.trim()} /> : null}
        {who ? <input type="hidden" name="who" value={who} /> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          {FILTER_FIELDS.map((field) => {
            const current = value[field];
            const listed = choices[field].find((c) => c.toLowerCase() === current.toLowerCase());
            // A value typed into the address that nobody has still shows, so it can be undone.
            const options = current && !listed ? [current, ...choices[field]] : choices[field];
            return (
              <label key={field} className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
                {FILTER_LABELS[field]}
                <select
                  name={field}
                  value={listed ?? current}
                  onChange={(event) => setValue({ ...value, [field]: event.target.value })}
                  className="field w-full"
                >
                  <option value="">Any</option>
                  {options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            name="mentoring"
            value="1"
            checked={value.mentoring}
            onChange={(event) => setValue({ ...value, mentoring: event.target.checked })}
            className="size-5"
          />
          Open to mentor
        </label>
        <div>
          <button type="submit" className="button button-primary" aria-busy={pending}>
            {pending ? "Applying…" : "Apply filters"}
          </button>
        </div>
      </form>
    </details>
  );
}
