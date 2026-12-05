import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LinkButton } from "@/components/ui/button";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { PAGE_SIZE, VIEWS, type View, parsePosition, parseView, recordHref } from "@/lib/admin/trail";
import { getCurrentAdmin } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/ui/cn";

import { loadRecord } from "../record";
import { RecordList } from "../record-list";

export const metadata: Metadata = { title: "Admin record" };

const ABOUT: Record<View, { says: string; empty: string }> = {
  decisions: {
    says: "Claims an admin approved or refused. They are deleted with the member's account.",
    empty: "No claim has been decided yet.",
  },
  status: {
    says: "Changes of members' verification status. This log cannot be edited, and a line stays, without the name, when an account is deleted.",
    empty: "No status has changed yet.",
  },
  suspensions: {
    says: "Suspensions and liftings, with the reason.",
    empty: "Nobody has been suspended.",
  },
  sections: {
    says: "Changes of members' batch and section.",
    empty: "No section has changed yet.",
  },
  events: {
    says: "Events approved, rejected or cancelled. The database does not show who decided.",
    empty: "No event has been decided yet.",
  },
};

export default function AdminRecordPage({ searchParams }: PageProps<"/admin/audit">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-2xl" />}>
      <AdminRecord searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminRecord({ searchParams }: Pick<PageProps<"/admin/audit">, "searchParams">) {
  const [query, admin] = await Promise.all([searchParams, getCurrentAdmin()]);
  if (!admin) redirect("/dashboard");

  const view = parseView(query.view);
  const before = parsePosition(query.before, view);
  const record = await loadRecord(await createClient(), view, PAGE_SIZE, before);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader motif="check" title="Admin record" description="What was decided, newest first. Nothing can be changed here." />

      <nav aria-label="Parts of the record">
        <ul className="flex flex-wrap gap-2">
          {(Object.keys(VIEWS) as View[]).map((key) => (
            <li key={key}>
              <Link
                href={recordHref(key)}
                aria-current={key === view ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold no-underline",
                  key === view ? "border-transparent bg-accent text-on-brand" : "border-border text-foreground hover:bg-white/[0.06]",
                )}
              >
                {VIEWS[key]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="view-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="view-heading" className="text-2xl font-extrabold">
            {VIEWS[view]}
          </h2>
          <p className="max-w-prose text-muted">{ABOUT[view].says}</p>
        </div>
        {record === null ? (
          <Alert tone="danger">We could not load this part of the record. Refresh the page to try again.</Alert>
        ) : record.lines.length === 0 ? (
          <EmptyState icon="shield-check" title={before ? "There is nothing older." : ABOUT[view].empty} />
        ) : (
          <RecordList lines={record.lines} level="h3" />
        )}
        <div className="flex flex-wrap items-center gap-3">
          {record?.older ? (
            <LinkButton href={recordHref(view, record.older)} variant="quiet" icon="arrow-right">
              Older
            </LinkButton>
          ) : null}
          {before ? (
            <Link href={recordHref(view)} className="inline-flex min-h-11 items-center">
              Back to the newest
            </Link>
          ) : null}
        </div>
      </section>

      <p className="flex flex-wrap gap-x-5 gap-y-2">
        <Link href="/admin">Back to Admin</Link>
        <Link href="/dashboard">Back to Home</Link>
      </p>
    </div>
  );
}
