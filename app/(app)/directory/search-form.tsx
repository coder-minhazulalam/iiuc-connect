"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Icon } from "@/components/ui/icons";
import { TOP_DISTRICTS } from "@/lib/directory/districts";
import { directoryHref, FILTER_FIELDS, NO_FILTERS, type Filters, type Who } from "@/lib/directory/query";

const TRY_EXAMPLES = ["software engineer", "python", "product", "cse", "Dhaka"] as const;

/**
 * Unified Alumni Network search bar, inline batch & district/location selectors,
 * quick filter pills (`All Alumni`, `Open to Mentor`, `Hiring / Referrals`, `By Batch`, `By Location`),
 * and collapsible `How search works` info drawer.
 */
export function SearchForm({
  q,
  who,
  filters,
  batchChoices,
  locationChoices,
}: {
  q: string;
  who: Who | null;
  filters: Filters;
  batchChoices: string[];
  locationChoices: string[];
}) {
  const router = useRouter();
  const [value, setValue] = useState(q);
  const [pending, startTransition] = useTransition();
  const [openDrawer, setOpenDrawer] = useState<"batch" | "location" | "how" | null>(null);

  const navigate = (next: { q?: string; who?: Who | null; filters?: Filters }) => {
    const nextQ = next.q ?? value;
    const nextWho = next.who === undefined ? who : next.who;
    const nextFilters = next.filters ?? filters;
    startTransition(() =>
      router.push(directoryHref({ q: nextQ, who: nextWho, filters: nextFilters })),
    );
  };

  const isHiring = q.trim().toLowerCase() === "hiring" || q.trim().toLowerCase() === "referral";
  const isAllAlumni =
    !filters.mentoring && !isHiring && !filters.batch && !filters.location && !q.trim();

  const currentBatch =
    batchChoices.find((b) => b.toLowerCase() === filters.batch.toLowerCase()) ?? filters.batch;
  const resolvedBatches =
    filters.batch && !batchChoices.some((b) => b.toLowerCase() === filters.batch.toLowerCase())
      ? [filters.batch, ...batchChoices]
      : batchChoices;

  const currentLocation =
    locationChoices.find((l) => l.toLowerCase() === filters.location.toLowerCase()) ??
    filters.location;
  const resolvedLocations =
    filters.location &&
    !locationChoices.some((l) => l.toLowerCase() === filters.location.toLowerCase())
      ? [filters.location, ...locationChoices]
      : locationChoices;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Unified Pill Search Bar */}
      <form
        action="/directory"
        method="get"
        role="search"
        className="flex flex-col gap-2 rounded-2xl border border-emerald-800/70 bg-surface p-2 shadow-card transition-colors focus-within:border-accent/70 md:flex-row md:items-center md:rounded-full md:pl-5 md:pr-2"
        onSubmit={(event) => {
          event.preventDefault();
          navigate({ q: value });
        }}
      >
        {who ? <input type="hidden" name="who" value={who} /> : null}
        {FILTER_FIELDS.filter((f) => f !== "batch" && f !== "location").map((field) =>
          filters[field] ? (
            <input key={field} type="hidden" name={field} value={filters[field]} />
          ) : null,
        )}
        {filters.mentoring ? <input type="hidden" name="mentoring" value="1" /> : null}

        <div className="flex min-w-0 flex-1 items-center gap-3 px-2 md:px-0">
          <Icon name="search" className="size-4 shrink-0 text-accent" />
          <label htmlFor="directory-q" className="sr-only">
            Search alumni by name, company, skill, or batch
          </label>
          <input
            id="directory-q"
            name="q"
            type="search"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            maxLength={200}
            autoComplete="off"
            placeholder="Search alumni by name, company, skill, or batch..."
            className="min-h-10 w-full min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted/80 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 md:shrink-0">
          <label htmlFor="directory-batch" className="sr-only">
            Filter by Batch
          </label>
          <select
            id="directory-batch"
            name="batch"
            value={currentBatch}
            onChange={(event) =>
              navigate({ filters: { ...filters, batch: event.target.value } })
            }
            className="h-9 cursor-pointer rounded-full border border-emerald-800/70 bg-surface-2/80 px-3.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/60 focus:border-accent focus:outline-none"
          >
            <option value="">All Batches</option>
            {resolvedBatches.map((batch) => (
              <option key={batch} value={batch}>
                Batch {batch}
              </option>
            ))}
          </select>

          <label htmlFor="directory-location" className="sr-only">
            Filter by District or Location
          </label>
          <select
            id="directory-location"
            name="location"
            value={currentLocation}
            onChange={(event) =>
              navigate({ filters: { ...filters, location: event.target.value } })
            }
            className="h-9 max-w-[165px] cursor-pointer rounded-full border border-emerald-800/70 bg-surface-2/80 px-3.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/60 focus:border-accent focus:outline-none"
          >
            <option value="">All Locations</option>
            {resolvedLocations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="h-9 cursor-pointer rounded-full bg-accent px-5 text-sm font-bold text-on-brand shadow-sm transition-all hover:bg-brand disabled:opacity-70"
          >
            {pending ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      {/* Try Suggestions */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted">Try:</span>
        {TRY_EXAMPLES.map((example) => (
          <Link
            key={example}
            href={directoryHref({ q: example, who, filters })}
            onClick={() => setValue(example)}
            className="inline-flex h-7 items-center rounded-full border border-emerald-800/60 bg-surface/80 px-3 text-xs font-medium text-muted no-underline transition-colors hover:border-accent/60 hover:text-foreground"
          >
            {example}
          </Link>
        ))}
      </div>

      {/* Bottom Filter Pills + How Search Works */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setValue("");
              setOpenDrawer(null);
              navigate({ q: "", who: "alumni", filters: NO_FILTERS });
            }}
            className={`inline-flex h-9 cursor-pointer items-center rounded-full border px-4 text-xs font-bold transition-all ${
              isAllAlumni
                ? "border-transparent bg-accent text-on-brand shadow-sm"
                : "border-emerald-800/70 bg-surface/90 text-foreground hover:border-accent/60"
            }`}
          >
            All Alumni
          </button>

          <button
            type="button"
            onClick={() =>
              navigate({ filters: { ...filters, mentoring: !filters.mentoring } })
            }
            className={`inline-flex h-9 cursor-pointer items-center rounded-full border px-4 text-xs font-bold transition-all ${
              filters.mentoring
                ? "border-transparent bg-accent text-on-brand shadow-sm"
                : "border-emerald-800/70 bg-surface/90 text-foreground hover:border-accent/60"
            }`}
          >
            Open to Mentor
          </button>

          <button
            type="button"
            onClick={() => {
              const nextQ = isHiring ? "" : "hiring";
              setValue(nextQ);
              navigate({ q: nextQ });
            }}
            className={`inline-flex h-9 cursor-pointer items-center rounded-full border px-4 text-xs font-bold transition-all ${
              isHiring
                ? "border-transparent bg-accent text-on-brand shadow-sm"
                : "border-emerald-800/70 bg-surface/90 text-foreground hover:border-accent/60"
            }`}
          >
            Hiring / Referrals
          </button>

          <button
            type="button"
            onClick={() => setOpenDrawer((prev) => (prev === "batch" ? null : "batch"))}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all ${
              filters.batch || openDrawer === "batch"
                ? "border-accent/70 bg-accent/15 text-accent"
                : "border-emerald-800/70 bg-surface/90 text-foreground hover:border-accent/60"
            }`}
          >
            <span>{filters.batch ? `Batch ${filters.batch}` : "By Batch"}</span>
          </button>

          <button
            type="button"
            onClick={() => setOpenDrawer((prev) => (prev === "location" ? null : "location"))}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all ${
              filters.location || openDrawer === "location"
                ? "border-accent/70 bg-accent/15 text-accent"
                : "border-emerald-800/70 bg-surface/90 text-foreground hover:border-accent/60"
            }`}
          >
            <span>{filters.location ? filters.location : "By Location"}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setOpenDrawer((prev) => (prev === "how" ? null : "how"))}
          aria-expanded={openDrawer === "how"}
          className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors ${
            openDrawer === "how"
              ? "border-accent/70 bg-accent/15 text-accent"
              : "border-emerald-800/70 bg-surface/90 text-muted hover:border-accent/60 hover:text-foreground"
          }`}
        >
          <span className="inline-flex size-4 items-center justify-center rounded-full border border-accent/60 text-[10px] font-bold text-accent">
            i
          </span>
          <span>How search works</span>
          <Icon
            name="chevron-down"
            className={`size-3.5 transition-transform duration-200 ${
              openDrawer === "how" ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {/* Expandable Drawers */}
      {openDrawer === "batch" && (
        <div className="animate-[fadeIn_200ms_ease-out] rounded-2xl border border-emerald-800/70 bg-surface p-4 shadow-card">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-accent">
              Filter Alumni by Batch
            </p>
            {filters.batch ? (
              <button
                type="button"
                onClick={() => navigate({ filters: { ...filters, batch: "" } })}
                className="cursor-pointer text-xs font-semibold text-muted hover:text-foreground"
              >
                Clear batch
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {resolvedBatches.map((b) => {
              const active = filters.batch.toLowerCase() === b.toLowerCase();
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() =>
                    navigate({ filters: { ...filters, batch: active ? "" : b } })
                  }
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? "border-transparent bg-accent text-on-brand"
                      : "border-emerald-800/60 bg-surface-2/60 text-foreground hover:border-accent/60"
                  }`}
                >
                  Batch {b}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {openDrawer === "location" && (
        <div className="animate-[fadeIn_200ms_ease-out] rounded-2xl border border-emerald-800/70 bg-surface p-4 shadow-card">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-accent">
              Filter Alumni by District &amp; Location
            </p>
            {filters.location ? (
              <button
                type="button"
                onClick={() => navigate({ filters: { ...filters, location: "" } })}
                className="cursor-pointer text-xs font-semibold text-muted hover:text-foreground"
              >
                Clear location
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TOP_DISTRICTS.map((district) => {
              const active = filters.location.toLowerCase() === district.toLowerCase();
              return (
                <button
                  key={district}
                  type="button"
                  onClick={() =>
                    navigate({
                      filters: { ...filters, location: active ? "" : district },
                    })
                  }
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? "border-transparent bg-accent text-on-brand"
                      : "border-emerald-800/60 bg-surface-2/60 text-foreground hover:border-accent/60"
                  }`}
                >
                  {district}
                </button>
              );
            })}
          </div>
          <p className="mt-2.5 text-[11px] text-muted">
            Need another district? Use the <strong className="text-foreground">All Locations</strong>{" "}
            dropdown in the search bar for all 64 districts of Bangladesh and international cities.
          </p>
        </div>
      )}

      {openDrawer === "how" && (
        <div className="animate-[fadeIn_200ms_ease-out] rounded-2xl border border-emerald-800/70 bg-surface p-4 text-sm leading-6 text-muted shadow-card">
          Type an alumni name, skill, company, department, or batch in any mix. Results are ranked
          best match first: name counts most, then skills and job title, then company and
          department. Use <strong className="text-foreground">All Batches</strong> and{" "}
          <strong className="text-foreground">All Locations</strong> to narrow alumni by batch or
          district.
        </div>
      )}
    </div>
  );
}
