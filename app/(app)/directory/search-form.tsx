"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { directoryHref, FILTER_FIELDS, type Filters, type Who } from "@/lib/directory/query";

/**
 * The directory search box. It navigates inside a transition, so the box, the typed text and
 * the previous results stay on screen while the new results load (the page's Suspense
 * fallback would otherwise replace everything, including this form).
 */
export function SearchForm({ q, who, filters }: { q: string; who: Who | null; filters: Filters }) {
  const router = useRouter();
  const [value, setValue] = useState(q);
  const [pending, startTransition] = useTransition();

  return (
    <form
      action="/directory"
      method="get"
      role="search"
      className="flex items-center gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(() => router.push(directoryHref({ q: value, who, filters })));
      }}
    >
      {who ? <input type="hidden" name="who" value={who} /> : null}
      {FILTER_FIELDS.map((field) =>
        filters[field] ? <input key={field} type="hidden" name={field} value={filters[field]} /> : null,
      )}
      {filters.mentoring ? <input type="hidden" name="mentoring" value="1" /> : null}
      <label htmlFor="directory-q" className="sr-only">
        Search
      </label>
      <input
        id="directory-q"
        name="q"
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        maxLength={200}
        autoComplete="off"
        placeholder="Name, skill, company or batch"
        className="field min-w-0 flex-1 rounded-full bg-surface px-6"
      />
      <button type="submit" className="button button-primary" aria-busy={pending}>
        {pending ? "Searching…" : "Search"}
      </button>
    </form>
  );
}
