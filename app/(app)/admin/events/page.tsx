import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentAdmin } from "@/lib/auth/admin";
import { EVENT_TYPE_LABEL, audienceLabel, eventWhen } from "@/lib/events/format";
import { createClient } from "@/lib/supabase/server";
import { relativeTime } from "@/lib/ui/format";

import { EVENT_COLUMNS } from "../../events/event-card";

import { EventDecisionForm } from "./decision-form";

export const metadata: Metadata = { title: "Events to check" };

// Fixed messages looked up by code, so nothing from the URL is shown as text.
const NOTICES: Record<string, string> = {
  approve: "Approved. Its audience can see it now, and the organiser was told.",
  reject: "Rejected. The organiser can read your reason.",
};

export default function EventQueuePage({ searchParams }: PageProps<"/admin/events">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-2xl" />}>
      <Queue searchParams={searchParams} />
    </Suspense>
  );
}

async function Queue({ searchParams }: Pick<PageProps<"/admin/events">, "searchParams">) {
  const [params, admin] = await Promise.all([searchParams, getCurrentAdmin()]);
  if (!admin) redirect("/dashboard");

  const supabase = await createClient();
  const { data: events, error } = await supabase
    .from("events")
    .select(`${EVENT_COLUMNS}, description, created_at, organiser:profiles!events_organiser_id_fkey(id, full_name), event_links(url)`)
    .eq("status", "waiting")
    .gt("starts_at", new Date().toISOString())
    .order("starts_at");
  if (error) {
    console.error("event queue failed:", error.code);
    return <Alert tone="danger">We could not load the events. Refresh the page to try again.</Alert>;
  }
  const notice = typeof params.done === "string" ? NOTICES[params.done] : undefined;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        motif="check"
        title="Events to check"
        description="Approve an event only if it is real, safe and meant for the people it names. What you approve here cannot be rewritten later."
        actions={<Badge tone={events.length > 0 ? "warn" : "neutral"}>{events.length} waiting</Badge>}
      />
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      {events.length === 0 ? (
        <EmptyState icon="calendar" title="No events are waiting." description="New ones appear here, the soonest first." />
      ) : (
        <ul className="flex flex-col gap-4">
          {events.map((event) => (
            <Card as="li" key={event.id} className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="ink">{EVENT_TYPE_LABEL[event.type]}</Badge>
                <Badge tone="accent">For {audienceLabel(event)}</Badge>
              </div>
              <h2 className="text-xl font-extrabold break-words">{event.title}</h2>
              <p className="max-w-prose leading-7 break-words whitespace-pre-line">{event.description}</p>
              <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {[
                  ["When", eventWhen(event.starts_at, event.ends_at)],
                  ["Place", event.place ?? "None, online only"],
                  ...(event.topic ? [["Topic", event.topic], ["Speaker", event.speaker ?? ""]] : []),
                  ["Seats", event.seats ? String(event.seats) : "No limit"],
                  // Shown as text: an admin reads where it goes before anyone clicks it.
                  ["Online link", event.event_links?.url ?? "None"],
                  ["Sent", relativeTime(event.created_at)],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="font-semibold break-words">{value}</dd>
                  </div>
                ))}
                <div className="min-w-0">
                  <dt className="text-sm text-muted">Organiser</dt>
                  <dd className="font-semibold break-words">
                    {event.organiser ? (
                      <Link href={`/members/${event.organiser.id}`}>{event.organiser.full_name || "Name not given"}</Link>
                    ) : (
                      "Account deleted"
                    )}
                  </dd>
                </div>
              </dl>
              <EventDecisionForm eventId={event.id} title={event.title} />
            </Card>
          ))}
        </ul>
      )}
      <Link href="/dashboard" className="self-start">
        Back to Home
      </Link>
    </div>
  );
}
