/** Page size and URL parsing for the member directory. */
export const PAGE_SIZE = 20;
export const MAX_PAGE = 500;

export function parsePage(input: unknown): number {
  if (typeof input !== "string" || !/^[1-9]\d*$/.test(input)) return 1;
  return Math.min(Number(input), MAX_PAGE);
}

export type Who = "student" | "alumni";

export function parseWho(input: unknown): Who | null {
  return input === "student" || input === "alumni" ? input : null;
}

/** The text filters on the Network page, in the order they are shown (D-055). */
export const FILTER_FIELDS = ["department", "batch", "year", "location", "industry"] as const;
export type FilterField = (typeof FILTER_FIELDS)[number];
export type Filters = Record<FilterField, string> & { mentoring: boolean };

export const FILTER_LABELS: Record<FilterField, string> = {
  department: "Department",
  batch: "Batch",
  year: "Graduation year",
  location: "Location",
  industry: "Industry",
};

export const NO_FILTERS: Filters = {
  department: "",
  batch: "",
  year: "",
  location: "",
  industry: "",
  mentoring: false,
};

const MAX_FILTER_LENGTH = 120;

/** Reads the filters from the address. Anything unexpected is treated as not chosen. */
export function parseFilters(params: Record<string, unknown>): Filters {
  const filters = { ...NO_FILTERS };
  for (const field of FILTER_FIELDS) {
    const value = params[field];
    if (typeof value === "string") filters[field] = value.trim().slice(0, MAX_FILTER_LENGTH);
  }
  if (!/^(19|20)\d\d$/.test(filters.year)) filters.year = "";
  filters.mentoring = params.mentoring === "1";
  return filters;
}

/** What the search functions take; null when nothing is chosen. */
export function dbFilters(filters: Filters): Record<string, string> | null {
  const chosen: Record<string, string> = {};
  for (const field of FILTER_FIELDS) if (filters[field]) chosen[field] = filters[field];
  if (filters.mentoring) chosen.mentoring = "true";
  return Object.keys(chosen).length > 0 ? chosen : null;
}

/** The address of the Network page for a search. Only what is chosen appears in it. */
export function directoryHref({
  q,
  who,
  filters,
  page = 1,
}: {
  q: string;
  who: Who | null;
  filters: Filters;
  page?: number;
}): string {
  const search = new URLSearchParams();
  if (q.trim()) search.set("q", q.trim());
  if (who) search.set("who", who);
  for (const field of FILTER_FIELDS) if (filters[field]) search.set(field, filters[field]);
  if (filters.mentoring) search.set("mentoring", "1");
  if (page > 1) search.set("page", String(page));
  const text = search.toString();
  return text ? `/directory?${text}` : "/directory";
}
