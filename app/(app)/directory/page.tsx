import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { Suspense } from "react";

import { LinkButton } from "@/components/ui/button";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icons";
import { Pagination } from "@/components/ui/nav";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import {
  dbFilters,
  directoryHref,
  FILTER_FIELDS,
  FILTER_LABELS,
  type FilterField,
  NO_FILTERS,
  PAGE_SIZE,
  parseFilters,
  parsePage,
  parseWho,
} from "@/lib/directory/query";
import { publicEnv } from "@/lib/env";
import { searchDirectory } from "@/lib/search/directory";
import { onlyRelated } from "@/lib/search/related";
import { healStaleEmbeddings } from "@/lib/search/heal";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { FilterPanel } from "./filter-panel";
import { CseDirectoryGrid } from "./cse-directory-grid";
import { MemberCard } from "./member-card";
import { SearchForm } from "./search-form";

export const metadata: Metadata = { title: "Network" };

const DESCRIPTION = "Verified IIUC students and graduates who have chosen to be listed.";

export default function DirectoryPage({
  searchParams,
}: PageProps<"/directory">) {
  return (
    <Suspense fallback={<DirectorySkeleton />}>
      <Directory searchParams={searchParams} />
    </Suspense>
  );
}

function DirectorySkeleton() {
  return (
    <>
      <PageHeader motif="network" title="Network" description={DESCRIPTION} />
      <Skeleton className="h-12" />
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="aspect-[10/11] rounded-tr-[2.75rem]" />
        ))}
      </div>
    </>
  );
}

async function Directory({
  searchParams,
}: Pick<PageProps<"/directory">, "searchParams">) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/sign-in?next=/directory");

  const supabase = await createClient();
  const { data: me } = await supabase
    .from("profiles")
    .select("verification_status")
    .eq("id", user.id)
    .maybeSingle();

  if (me?.verification_status === "suspended") redirect("/verify");
  if (!me || !isVerified(me.verification_status)) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <PageHeader motif="network" title="Network" />
        <Alert tone="info" title="Verification comes first">
          Only members whose IIUC affiliation is verified can use this page, so everyone on it can
          trust who they find.
        </Alert>
        <div>
          <LinkButton href="/verify" icon="arrow-right">
            Verify my IIUC affiliation
          </LinkButton>
        </div>
      </div>
    );
  }

  const q = typeof params.q === "string" ? params.q.slice(0, 200) : "";
  const who = parseWho(params.who);
  const filters = parseFilters(params);
  const chosen = dbFilters(filters);
  const page = parsePage(params.page);
  const from = (page - 1) * PAGE_SIZE;

  // searchDirectory ranks by weight, tolerates typos and also finds members by meaning (D-045);
  // it falls back to words only if the meaning step is unavailable. It runs as the viewer,
  // so Row Level Security applies, and it hides private and unverified
  // profiles and the viewer themselves (an admin can read private ones).
  const [{ rows: members, error, degraded }, options] = await Promise.all([
    searchDirectory(supabase, { q, who, filters: chosen, limit: PAGE_SIZE, offset: from }),
    // The values the filters offer. A failure only hides the panel; the search still works.
    supabase.rpc("directory_filter_options"),
  ]);
  if (options.error) console.error("directory filter options failed:", options.error.code);

  // Embed a few profiles that changed or were just verified, after the page is sent. The token
  // is read now because request cookies cannot be read inside after().
  const { data: auth } = await supabase.auth.getSession();
  const token = auth.session?.access_token ?? null;
  after(() =>
    healStaleEmbeddings({
      url: publicEnv.NEXT_PUBLIC_SUPABASE_URL,
      key: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      token,
    }),
  );

  // A page past the end is an empty result, not a failure.
  const pastTheEnd = !error && page > 1 && members.length === 0;
  if (error) {
    return <Alert tone="danger">We could not load people. Refresh the page to try again.</Alert>;
  }

  const total = members[0]?.total ?? 0;
  const related = onlyRelated(q, page, members);
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (target: number, filter: typeof who = who) =>
    directoryHref({ q, who: filter, filters, page: target });

  const choices = Object.fromEntries(
    FILTER_FIELDS.map((field) => [
      field,
      (options.data ?? []).filter((o) => o.field === field).map((o) => o.value),
    ]),
  ) as Record<FilterField, string[]>;
  const chips = [
    ...FILTER_FIELDS.filter((field) => filters[field]).map((field) => ({
      label: `${FILTER_LABELS[field]}: ${filters[field]}`,
      without: { ...filters, [field]: "" },
    })),
    ...(filters.mentoring ? [{ label: "Open to mentor", without: { ...filters, mentoring: false } }] : []),
  ];
  const unfiltered = directoryHref({ q, who, filters: NO_FILTERS });

  // Who on this page takes mentoring requests, for the marker on their tile. Row Level
  // Security hides settings the viewer may not read; a failure only drops the marker.
  const { data: mentors } = members.length
    ? await supabase
        .from("mentor_profiles")
        .select("id")
        .eq("accepting_requests", true)
        .in(
          "id",
          members.map((m) => m.id),
        )
    : { data: null };
  const mentoring = new Set((mentors ?? []).map((m) => m.id));

  const pills = [
    { label: "Students and graduates", filter: null },
    { label: "Graduates", filter: "alumni" as const },
    { label: "Students", filter: "student" as const },
  ];

  return (
    <>
      <PageHeader motif="network" title="Network" description={DESCRIPTION} />

      <div className="flex flex-col gap-4">
        <SearchForm key={`search ${href(1)}`} q={q} who={who} filters={filters} />
        <nav aria-label="Show" className="flex flex-wrap gap-2">
          {pills.map((p) => (
            <Link
              key={p.label}
              href={href(1, p.filter)}
              aria-current={who === p.filter ? "true" : undefined}
              className={`pill inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold no-underline ${
                who === p.filter
                  ? "border-transparent bg-accent text-on-brand"
                  : "border-white/30 text-foreground hover:bg-white/10"
              }`}
            >
              {p.label}
            </Link>
          ))}
        </nav>
        {options.error ? (
          <p className="text-sm text-muted">Filters are unavailable right now. Search still works.</p>
        ) : (
          <FilterPanel key={`filters ${href(1)}`} q={q} who={who} filters={filters} choices={choices} />
        )}
        {chips.length > 0 ? (
          <ul aria-label="Chosen filters" className="flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <li key={chip.label}>
                <Link
                  href={directoryHref({ q, who, filters: chip.without })}
                  aria-label={`Remove filter ${chip.label}`}
                  className="pill inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-brand/60 bg-surface px-4 text-sm font-semibold break-all text-foreground no-underline hover:bg-white/10"
                >
                  {chip.label}
                  <span aria-hidden="true">×</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href={unfiltered} className="inline-flex min-h-11 items-center px-2 text-sm font-semibold">
                Clear filters
              </Link>
            </li>
          </ul>
        ) : null}
        {degraded ? <Alert tone="info">Showing word matches only for now.</Alert> : null}
        {!q.trim() ? (
          <div className="cascade flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-muted">Try</span>
            {["software engineer", "python", "product", "cse", "Dhaka"].map((example) => (
              <Link
                key={example}
                href={directoryHref({ q: example, who, filters })}
                className="pill inline-flex min-h-11 items-center rounded-full border border-white/20 px-4 text-sm font-semibold text-foreground no-underline hover:bg-white/10"
              >
                {example}
              </Link>
            ))}
          </div>
        ) : null}
        <details className="group max-w-prose rounded-xl border border-border bg-surface">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 text-sm font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
            How search works
            <Icon name="chevron-down" className="size-4 text-muted transition-transform duration-300 group-open:rotate-180" />
          </summary>
          <p className="faq-answer px-4 pb-4 text-sm leading-6 text-muted">
            Type a name, skill, company, department or batch, in any mix. Results are ranked best match first: a
            name counts for most, then skills and job title, then company and department. A small typo still finds
            people, and so does a different word with the same meaning: &quot;lawyer&quot; can find someone who
            studies law. Those matches come after the exact ones. Filters narrow the results to members whose
            profile has exactly that value, whatever the capitals. Members who chose &quot;Only me&quot; do not
            appear.
          </p>
        </details>
      </div>

        {total > 0 || q.trim() || chosen || pastTheEnd ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm font-semibold text-muted">
              {pastTheEnd
                ? "There is no page " + page + " of these results."
                : total === 0
                  ? "0 members"
                  : related
                  ? `No exact match. ${total} related by meaning`
                  : `${total} ${total === 1 ? "member" : "members"}${
                      last > 1 ? `, page ${page} of ${last}` : ""
                    }`}
            </p>
            {pastTheEnd ? <Link href={href(1)}>Go to the first page</Link> : null}
          </div>
        ) : null}

        {related ? (
          <Alert tone="info" title="No member matches those words">
            These are only the closest by meaning, and may have nothing to do with what you typed.
          </Alert>
        ) : null}

        {members && members.length > 0 ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
            {members.map((member) => (
              <MemberCard key={member.id} member={member} mentoring={mentoring.has(member.id)} />
            ))}
          </ul>
        ) : pastTheEnd || (!q.trim() && !chosen) ? null : (
          <EmptyState
            icon="users"
            title="Nobody found"
            description={
              chosen
                ? "Nobody matches all of these filters. Remove one and look again."
                : "Try fewer words, or a skill or company instead of a name."
            }
            action={
              <LinkButton href={chosen ? unfiltered : "/directory"} variant="quiet">
                {chosen ? "Clear filters" : "Clear the search"}
              </LinkButton>
            }
          />
        )}

        <Pagination
          page={page}
          pageCount={last}
          hrefFor={href}
          previousLabel="Previous page"
          nextLabel="Next page"
        />

        <CseDirectoryGrid />
    </>
  );
}
