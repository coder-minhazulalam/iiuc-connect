import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { audienceFilter } from "@/lib/events/audience";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { EVENT_COLUMNS, EventCard } from "../events/event-card";

export const metadata: Metadata = { title: "CampusLife" };

export default function CampusLifePage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-7xl rounded-2xl" />}>
      <CampusLifeContent />
    </Suspense>
  );
}

async function CampusLifeContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/campusLife");

  const supabase = await createClient();
  const [{ data: me }, { data: groups }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, affiliation, verification_status, batch")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.rpc("my_groups").maybeSingle(),
  ]);

  if (me?.verification_status === "suspended") redirect("/verify");
  const verified = Boolean(me && isVerified(me.verification_status));

  const eventsRes = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .or(audienceFilter(groups))
    .eq("status", "approved")
    .gt("ends_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .limit(24);

  const allEvents = eventsRes.data ?? [];
  const seminars = allEvents.filter((e) => e.type === "workshop");
  const otherEvents = allEvents.filter((e) => e.type !== "workshop");

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
      <PageHeader
        motif="arc"
        title="CampusLife"
        description="Campus seminars, workshops, events, and your verified IIUC student identity."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/events"
              className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink no-underline hover:border-accent/50"
            >
              Browse All Events
            </Link>
            {verified ? (
              <Link
                href="/events/new"
                className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-brand no-underline hover:opacity-90"
              >
                Host Event / Seminar
              </Link>
            ) : null}
          </div>
        }
      />

      {/* Campus Verification Banner */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Icon name="shield-check" className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-ink">
                IIUC Campus Verification
              </h2>
              <Badge tone={verified ? "brand" : "warn"}>
                {verified ? "Verified" : "Verification needed"}
              </Badge>
            </div>
            <p className="mt-0.5 text-sm text-muted">
              {verified
                ? "Your IIUC identity is verified. You can RSVP to campus seminars and host events."
                : "Upload your student ID or graduate proof to unlock campus events and RSVPs."}
            </p>
          </div>
        </div>
        <Link
          href="/verify"
          className="rounded-xl border border-line bg-bg px-4 py-2 text-sm font-semibold text-ink no-underline hover:border-accent/50"
        >
          {verified ? "View Verification" : "Verify Account"}
        </Link>
      </section>

      {/* Seminars & Workshops */}
      <section aria-labelledby="campus-seminars-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h2 id="campus-seminars-heading" className="text-xl font-semibold text-ink">
              Seminars &amp; Workshops
            </h2>
            <p className="text-sm text-muted">
              Technical talks, alumni seminars, and hands-on campus workshops.
            </p>
          </div>
          <Link href="/events?show=workshops" className="text-sm">
            View all workshops
          </Link>
        </div>

        {eventsRes.error ? (
          <p role="alert" className="text-danger">
            Could not load seminars and events. Please reload the page.
          </p>
        ) : seminars.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            No upcoming seminars or workshops are scheduled right now.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {seminars.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </ul>
        )}
      </section>

      {/* Other Campus Events */}
      <section aria-labelledby="campus-events-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h2 id="campus-events-heading" className="text-xl font-semibold text-ink">
              Campus Events &amp; Gatherings
            </h2>
            <p className="text-sm text-muted">
              Reunions, batch meetups, and CSE department activities.
            </p>
          </div>
          <Link href="/events" className="text-sm">
            All campus events
          </Link>
        </div>

        {otherEvents.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            No additional campus events are listed yet.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {otherEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
