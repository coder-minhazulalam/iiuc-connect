import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { SidePanelLayout } from "@/components/ui/browse";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { EVENT_TYPE_LABEL, audienceLabel, eventWhen, seatsLabel, toDhakaInput } from "@/lib/events/format";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { ReportLink } from "../../report/report-link";
import { joinEvent, leaveEvent } from "../actions";
import { EVENT_COLUMNS, EVENT_STATUS, whereLabel } from "../event-card";
import { CancelForm, ChangeForm } from "../forms";

export const metadata: Metadata = { title: "Event" };

// Fixed messages looked up by code, so nothing from the URL is shown as text.
const NOTICES = {
  joined: "You are going.",
  queued: "It is full, so you are on the waiting list. We tell you if a seat opens up.",
  leftevent: "You are no longer on the list.",
  changed: "Saved.",
  cancelled: "Cancelled.",
} as const;

export default function EventPage({ params, searchParams }: PageProps<"/events/[id]">) {
  return (
    <Suspense fallback={<EventSkeleton />}>
      <Event params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function EventSkeleton() {
  return (
    <>
      <Skeleton className="h-28 rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-10">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    </>
  );
}

async function Event({ params, searchParams }: Pick<PageProps<"/events/[id]">, "params" | "searchParams">) {
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!user) redirect(`/sign-in?next=/events/${encodeURIComponent(id)}`);
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const [found, me, place, line, decision] = await Promise.all([
    // The link comes back only for someone going, the organiser and admins (row security).
    supabase
      .from("events")
      .select(`${EVENT_COLUMNS}, description, organiser_id, organiser:profiles!events_organiser_id_fkey(full_name, visibility), event_links(url)`)
      .eq("id", id)
      .maybeSingle(),
    supabase.from("profiles").select("role, verification_status").eq("id", user.id).maybeSingle(),
    supabase.from("event_attendees").select("state").eq("event_id", id).eq("user_id", user.id).maybeSingle(),
    supabase.rpc("my_place_in_line", { p_event: id }),
    supabase.from("event_decisions").select("action, reason").eq("event_id", id).not("reason", "is", null).limit(1).maybeSingle(),
  ]);
  if (found.error) {
    console.error("event page failed:", found.error.code);
    return <Alert tone="danger">We could not load this event. Refresh the page to try again.</Alert>;
  }
  const event = found.data;
  if (!event) notFound();

  const now = new Date().getTime();
  const started = Date.parse(event.starts_at) <= now;
  const over = Date.parse(event.ends_at) <= now;
  const organiser = event.organiser_id === user.id;
  const admin = me.data?.role === "admin";
  const open = event.status === "approved" && !started;
  const full = event.seats !== null && event.going_count >= event.seats;
  const url = event.event_links?.url;
  // Refused for an organiser who has left the group, which hides the controls too.
  const people = organiser || admin ? await supabase.rpc("event_people", { p_event: id }) : null;
  const runs = organiser && (event.status === "waiting" || !people?.error);

  const noticeKey = (Object.keys(NOTICES) as (keyof typeof NOTICES)[]).find((key) => query[key] !== undefined);
  const created =
    query.created !== undefined && organiser
      ? event.status === "waiting"
        ? "Sent. An admin will check it, and we tell you when they have."
        : event.status === "approved"
          ? "Published."
          : null
      : null;

  const mine = place.data?.state;
  // As in send_report. An event withdrawn before it was approved is seen by nobody but admins.
  const reportable =
    !organiser &&
    event.organiser_id !== null &&
    (event.status === "approved" || event.status === "cancelled") &&
    !!me.data &&
    isVerified(me.data.verification_status);
  const panel = (
    <>
      <section aria-labelledby="going-heading" className="flex flex-col gap-4">
        <h2 id="going-heading" className="text-lg font-bold">
          {organiser ? "Your event" : "Are you going?"}
        </h2>
        <p className="font-semibold tabular-nums">{seatsLabel(event.going_count, event.seats)}</p>
        {event.status !== "approved" ? (
          <p className="text-muted">
            {event.status === "waiting" ? "It is not open yet." : "It is not open."}
          </p>
        ) : over ? (
          <p className="text-muted">It is over.</p>
        ) : organiser ? null : mine ? (
          <>
            <p className="text-muted">
              {mine === "going"
                ? "You are going."
                : `You are number ${line.data ?? "?"} in the waiting list.`}
            </p>
            {started ? null : (
              <form action={leaveEvent}>
                <input type="hidden" name="eventId" value={event.id} />
                <button type="submit" className="button button-quiet w-full">
                  {mine === "going" ? "I cannot go" : "Leave the waiting list"}
                </button>
              </form>
            )}
          </>
        ) : started ? (
          <p className="text-muted">It has started.</p>
        ) : (
          <form action={joinEvent} className="flex flex-col gap-3">
            <input type="hidden" name="eventId" value={event.id} />
            <button type="submit" className="button button-primary w-full">
              {full ? "Join the waiting list" : "Going"}
            </button>
            <p className="text-sm text-muted">The organiser and admins will see your name.</p>
          </form>
        )}
        {url && event.status === "approved" && !over ? (
          <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="button button-primary w-full text-center">
            Open the online link (new tab)
          </a>
        ) : event.online && open && !url ? (
          <p className="text-sm text-muted">People who are going see the online link here.</p>
        ) : null}
      </section>

      {people && !people.error ? (
        <section aria-labelledby="people-heading" className="border-t border-border pt-6">
          <h2 id="people-heading" className="text-lg font-bold">
            Names
          </h2>
          {people.data.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Nobody has joined yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {people.data.map((p) => (
                <li key={p.user_id} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 font-semibold break-words">
                    {p.open_profile ? <Link href={`/members/${p.user_id}`}>{p.full_name}</Link> : p.full_name}
                  </span>
                  <span className="shrink-0 text-muted">{p.state === "going" ? "Going" : "Waiting"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {(runs && (event.status === "waiting" || event.status === "approved") && !over) ||
      (admin && event.status === "approved" && !over) ? (
        <section aria-labelledby="manage-heading" className="border-t border-border pt-6">
          <h2 id="manage-heading" className="text-lg font-bold">
            Manage
          </h2>
          <details className="mt-2">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-danger">
              {event.status === "waiting" ? "Withdraw this event" : "Cancel this event"}
            </summary>
            <CancelForm eventId={event.id} needsReason={!runs} waiting={event.status === "waiting"} />
          </details>
        </section>
      ) : null}
    </>
  );

  return (
    <>
      <PageHeader motif="orbit" title={event.title} />
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="ink">{EVENT_TYPE_LABEL[event.type]}</Badge>
        <Badge>{audienceLabel(event)}</Badge>
        {event.status === "approved" && !organiser ? null : (
          <Badge tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].text}</Badge>
        )}
      </div>

      {created || noticeKey ? <Alert tone="success">{created ?? (noticeKey ? NOTICES[noticeKey] : null)}</Alert> : null}
      {query.problem !== undefined ? (
        <Alert tone="danger">That did not work. The event may have started or been cancelled.</Alert>
      ) : null}
      {event.status === "cancelled" && query.cancelled === undefined ? (
        <Alert tone="warn" title="This event was cancelled.">
          {decision.data?.reason ? `An admin wrote: ${decision.data.reason}` : null}
        </Alert>
      ) : null}
      {event.status === "rejected" || event.status === "expired" ? (
        <Alert tone="warn" title={event.status === "rejected" ? "An admin did not approve this." : "Its start time passed before an admin could check it."}>
          {decision.data?.reason ? <p>They wrote: {decision.data.reason}</p> : null}
          {organiser ? (
            <p className="mt-3">
              <LinkButton href={`/events/new?from=${event.id}`} variant="quiet">
                Use these details again
              </LinkButton>
            </p>
          ) : null}
        </Alert>
      ) : null}

      <SidePanelLayout panel={panel} panelLabel="Going and managing">
        <Card className="flex flex-col gap-5">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {[
              ["When", eventWhen(event.starts_at, event.ends_at)],
              ["Where", whereLabel(event)],
              ...(event.topic ? [["Topic", event.topic], ["Speaker", event.speaker ?? ""]] : []),
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="font-semibold break-words">{value}</dd>
              </div>
            ))}
            <div className="flex flex-col gap-1">
              <dt className="text-sm text-muted">Organiser</dt>
              <dd className="font-semibold break-words">
                {event.organiser && event.organiser_id && event.organiser.visibility !== "private" ? (
                  <Link href={`/members/${event.organiser_id}`}>{event.organiser.full_name}</Link>
                ) : (
                  event.organiser?.full_name || "A verified member"
                )}
              </dd>
            </div>
          </dl>
          <section aria-labelledby="about-heading" className="border-t border-border pt-5">
            <h2 id="about-heading" className="text-xl font-bold">
              What will happen
            </h2>
            <p className="mt-2 max-w-prose leading-7 break-words whitespace-pre-line">{event.description}</p>
          </section>
        </Card>

        {runs && open ? (
          <Card as="section">
            <details open={query.change !== undefined}>
              <summary className="min-h-11 cursor-pointer py-2 text-lg font-bold">Change the time, place or seats</summary>
              {/* Keyed on what is saved, so the form shows the new values after a change. */}
              <ChangeForm
                key={[event.starts_at, event.ends_at, event.place, url, event.seats].join("|")}
                eventId={event.id}
                initial={{
                  startsAt: toDhakaInput(event.starts_at),
                  endsAt: toDhakaInput(event.ends_at),
                  place: event.place ?? "",
                  link: url ?? "",
                  seats: event.seats ? String(event.seats) : "",
                }}
              />
            </details>
          </Card>
        ) : null}
        {reportable ? <ReportLink kind="event" id={event.id} /> : null}
        <Link href="/events" className="back-link">Back to events</Link>
      </SidePanelLayout>
    </>
  );
}
