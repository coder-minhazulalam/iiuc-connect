import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LinkButton } from "@/components/ui/button";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { EVENT_COLUMNS, EventCard } from "../events/event-card";
import { CampusEvents } from "../verify/campus-events";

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
  const { data: me } = await supabase
    .from("profiles")
    .select("full_name, affiliation, verification_status, batch")
    .eq("id", user.id)
    .maybeSingle();

  if (me?.verification_status === "suspended") redirect("/verify");
  const verified = Boolean(me && isVerified(me.verification_status));

  if (!verified) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <PageHeader
          motif="arc"
          title="CampusLife"
          description="Campus seminars, workshops, and events for verified IIUC members."
        />
        <Alert tone="info" title="Verification comes first">
          Only verified IIUC members can access CampusLife events and seminars.
        </Alert>
        <div>
          <LinkButton href="/verify" icon="arrow-right">
            Verify my IIUC affiliation
          </LinkButton>
        </div>
      </div>
    );
  }

  const eventsRes = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .eq("status", "approved")
    .order("starts_at", { ascending: false })
    .limit(50);

  const allEvents = eventsRes.data ?? [];
  const seminars = allEvents.filter((e) => e.type === "workshop");
  const otherEvents = allEvents.filter((e) => e.type !== "workshop");

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
      <PageHeader
        motif="arc"
        title="CampusLife"
        description="All campus seminars, workshops, and events for verified IIUC members."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/events"
              className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink no-underline hover:border-accent/50"
            >
              Browse All Events
            </Link>
            <Link
              href="/events/new"
              className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-brand no-underline hover:opacity-90"
            >
              Host Event / Seminar
            </Link>
          </div>
        }
      />

      {/* Curated Campus Events, Competitions, Clubs & Workshops */}
      <CampusEvents />

      {/* Member-Submitted Seminars & Workshops */}
      {seminars.length > 0 ? (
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

          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {seminars.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </ul>
        </section>
      ) : null}

      {/* Member-Submitted Campus Events */}
      {otherEvents.length > 0 ? (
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

          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {otherEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
