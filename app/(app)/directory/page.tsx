import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { Suspense } from "react";

import { LinkButton } from "@/components/ui/button";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { Pagination } from "@/components/ui/nav";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { ALUMNI_BATCHES, BD_DISTRICTS, mergeChoices } from "@/lib/directory/districts";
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

import { CseDirectoryGrid } from "./cse-directory-grid";
import { MemberCard, type Member } from "./member-card";
import { SearchForm } from "./search-form";

export const metadata: Metadata = { title: "Network" };

const DESCRIPTION = "Verified IIUC alumni and graduates who have chosen to be listed.";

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
    .select(
      "verification_status, affiliation, department, batch, full_name, headline, job_title, company, location, skills, visibility",
    )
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
  const who = parseWho(params.who) ?? "alumni";
  const filters = parseFilters(params);
  const chosen = dbFilters(filters);
  const page = parsePage(params.page);
  const from = (page - 1) * PAGE_SIZE;

  // searchDirectory ranks by weight, tolerates typos and also finds members by meaning (D-045);
  // it falls back to words only if the meaning step is unavailable. It runs as the viewer,
  // so Row Level Security applies, and it hides private and unverified
  // profiles and the viewer themselves (an admin can read private ones).
  const [{ rows: members, error, degraded }, options, cseAlumniResult] = await Promise.all([
    searchDirectory(supabase, { q, who, filters: chosen, limit: PAGE_SIZE, offset: from }),
    // The values the filters offer. A failure only hides the panel; the search still works.
    supabase.rpc("directory_filter_options"),
    // The CSE showcase has its own six-person pages and includes listed alumni beyond the
    // current search page. The search RPC applies the same verified/visibility rules as Network.
    supabase.rpc("search_members", {
      p_query: "",
      p_who: "alumni",
      p_limit: 50,
      p_offset: 0,
      p_filters: { department: "CSE" },
    }),
  ]);
  if (options.error) console.error("directory filter options failed:", options.error.code);
  if (cseAlumniResult.error) console.error("CSE alumni list failed:", cseAlumniResult.error.code);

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
  const batchChoices = mergeChoices(choices.batch, ALUMNI_BATCHES);
  const locationChoices = mergeChoices(choices.location, BD_DISTRICTS);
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
  const currentAlumni: Member | null =
    me?.affiliation === "alumni" &&
    me.department === "CSE" &&
    me.visibility !== "private" &&
    isVerified(me.verification_status)
      ? {
          id: user.id,
          full_name: me.full_name,
          headline: me.headline ?? "",
          job_title: me.job_title ?? "",
          company: me.company ?? "",
          location: me.location ?? "",
          department: me.department,
          batch: me.batch ?? "",
          affiliation: me.affiliation,
          skills: me.skills ?? [],
        }
      : null;
  const databaseAlumni: Member[] = [
    ...(cseAlumniResult.data ?? []),
    ...(currentAlumni ? [currentAlumni] : []),
  ];
  const cseAlumniIds = new Set(databaseAlumni.map((member) => member.id));
  // On the default alumni view, the CSE showcase is the home for these profiles. Avoid
  // rendering the same sole CSE alumnus again as a standalone result above that showcase.
  const hideShowcaseResult =
    !q.trim() &&
    !chosen &&
    members.length > 0 &&
    members.every((member) => cseAlumniIds.has(member.id));
  const mentorMemberIds = [...new Set([...members.map((member) => member.id), ...databaseAlumni.map((member) => member.id)])];
  const { data: mentors } = mentorMemberIds.length
    ? await supabase
        .from("mentor_profiles")
        .select("id")
        .eq("accepting_requests", true)
        .in("id", mentorMemberIds)
    : { data: null };
  const mentoring = new Set((mentors ?? []).map((m) => m.id));

  return (
    <>
      <PageHeader motif="network" title="Network" description={DESCRIPTION} />

      <div className="flex flex-col gap-4">
        <SearchForm
          key={`search ${href(1)}`}
          q={q}
          who={who}
          filters={filters}
          batchChoices={batchChoices}
          locationChoices={locationChoices}
        />
        {chips.length > 0 ? (
          <ul aria-label="Chosen filters" className="flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <li key={chip.label}>
                <Link
                  href={directoryHref({ q, who, filters: chip.without })}
                  aria-label={`Remove filter ${chip.label}`}
                  className="pill inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border border-brand/60 bg-surface px-4 text-xs font-semibold break-all text-foreground no-underline hover:bg-white/10"
                >
                  {chip.label}
                  <span aria-hidden="true">×</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href={unfiltered} className="inline-flex min-h-10 items-center px-2 text-xs font-semibold">
                Clear filters
              </Link>
            </li>
          </ul>
        ) : null}
        {degraded ? <Alert tone="info">Showing word matches only for now.</Alert> : null}
      </div>

        {!hideShowcaseResult && (total > 0 || q.trim() || chosen || pastTheEnd) ? (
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

        {!hideShowcaseResult && members && members.length > 0 ? (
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

        {!hideShowcaseResult ? (
          <Pagination
            page={page}
            pageCount={last}
            hrefFor={href}
            previousLabel="Previous page"
            nextLabel="Next page"
          />
        ) : null}

        <CseDirectoryGrid
          initialQuery={q}
          initialBatch={filters.batch}
          initialLocation={filters.location}
          initialMentorOnly={filters.mentoring}
          databaseAlumni={databaseAlumni}
          mentorIds={[...mentoring]}
        />
    </>
  );
}
