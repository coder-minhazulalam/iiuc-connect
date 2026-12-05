import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { LinkButton } from "@/components/ui/button";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import type { EventFormState } from "@/lib/events/form-state";
import { sectionLabel } from "@/lib/groups/section";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { type AudienceChoice, EventForm } from "../forms";

export const metadata: Metadata = { title: "Create an event" };

export default function NewEventPage({ searchParams }: PageProps<"/events/new">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-4xl rounded-2xl" />}>
      <NewEvent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewEvent({ searchParams }: Pick<PageProps<"/events/new">, "searchParams">) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/sign-in?next=/events/new");

  const supabase = await createClient();
  const from = z.uuid().safeParse(params.from);
  const [me, groups, old] = await Promise.all([
    supabase.from("profiles").select("verification_status, role").eq("id", user.id).maybeSingle(),
    supabase.rpc("my_groups").maybeSingle(),
    // An event that was not approved, to send again. The times are left out: they have usually passed.
    from.success
      ? supabase
          .from("events")
          .select("type, title, description, topic, speaker, place, seats, audience, event_links(url)")
          .eq("id", from.data)
          .eq("organiser_id", user.id)
          .maybeSingle()
      : null,
  ]);

  const title = <PageHeader motif="orbit" title="Create an event" />;
  if (me.error || groups.error || !me.data) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        {title}
        <Alert tone="danger">We could not load this page. Refresh it to try again.</Alert>
      </div>
    );
  }
  if (me.data.verification_status === "suspended") redirect("/verify");
  if (!isVerified(me.data.verification_status)) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        {title}
        <EmptyState
          icon="shield-check"
          title="Only verified members can create events."
          description="Check your verification to see what is left to do."
          action={<LinkButton href="/verify">Check your verification</LinkButton>}
        />
        <Link href="/events" className="back-link">Back to events</Link>
      </div>
    );
  }

  const g = groups.data;
  const audiences: AudienceChoice[] = [
    { value: "community", label: "All of CSE" },
    g?.batch
      ? { value: "batch", label: `My batch: ${g.batch}` }
      : { value: "batch", label: "My batch", unavailable: "Your batch is not set. Ask an admin to add it." },
    g?.batch && g.section_letter && g.section_gender
      ? { value: "section", label: `My section: ${g.batch}, ${sectionLabel(g.section_letter, g.section_gender)}` }
      : { value: "section", label: "My section", unavailable: "Your section is not confirmed yet." },
  ];
  const o = old?.data;
  const initial: NonNullable<EventFormState["values"]> = o
    ? {
        type: o.type,
        title: o.title,
        description: o.description,
        topic: o.topic ?? "",
        speaker: o.speaker ?? "",
        place: o.place ?? "",
        link: o.event_links?.url ?? "",
        seats: o.seats ? String(o.seats) : "",
        audience: o.audience,
      }
    : {};

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      {title}
      {o ? <Alert tone="info">We filled in the details of your earlier event. Choose the time again.</Alert> : null}
      <EventForm audiences={audiences} initial={initial} admin={me.data.role === "admin"} />
    </div>
  );
}
