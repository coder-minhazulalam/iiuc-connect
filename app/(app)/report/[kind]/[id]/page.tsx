import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { Alert, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import type { ReportKind } from "@/lib/moderation/report";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { ReportForm } from "../../report-form";

export const metadata: Metadata = { title: "Report" };

const paramsSchema = z.object({ kind: z.enum(["member", "job", "event"]), id: z.uuid() });

export default function ReportPage({ params }: PageProps<"/report/[kind]/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-2xl rounded-2xl" />}>
      <Report params={params} />
    </Suspense>
  );
}

async function Report({ params }: Pick<PageProps<"/report/[kind]/[id]">, "params">) {
  const [raw, user] = await Promise.all([params, getCurrentUser()]);
  const parsed = paramsSchema.safeParse(raw);
  if (!parsed.success) notFound();
  const { kind, id } = parsed.data;
  if (!user) redirect(`/sign-in?next=/report/${kind}/${id}`);

  const supabase = await createClient();
  const [{ data: me }, thing] = await Promise.all([
    supabase.from("profiles").select("verification_status").eq("id", user.id).maybeSingle(),
    find(supabase, kind, id),
  ]);
  if (!me || !isVerified(me.verification_status)) redirect("/verify");
  if (thing.error) {
    console.error("report page failed:", thing.error.code);
    return <Alert tone="danger">We could not load this. Refresh the page to try again.</Alert>;
  }
  // A member seen by nobody can still be reported by someone they have a session or an application
  // with. Their name is not shown then, and the database refuses everybody else.
  if (!thing.name && kind !== "member") notFound();
  if (thing.owner === user.id) notFound();

  const back = !thing.name
    ? { href: "/dashboard", text: "Back to Home" }
    : kind === "member"
      ? { href: `/members/${id}`, text: "Back to the member" }
      : { href: `/${kind}s/${id}`, text: `Back to the ${kind}` };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader
        motif="underline"
        title={`Report this ${kind}`}
        description="Only admins read it. The person is not told that you reported them."
      />
      {thing.name ? <p className="text-lg font-bold break-words">{thing.name}</p> : null}
      <ReportForm kind={kind} targetId={id} back={back} />
    </div>
  );
}

/** What it is called and whose it is, if this member can see it. */
async function find(supabase: Awaited<ReturnType<typeof createClient>>, kind: ReportKind, id: string) {
  if (kind === "member") {
    const { data, error } = await supabase.from("profiles").select("id, full_name").eq("id", id).maybeSingle();
    return { name: data ? data.full_name || "Name not given" : undefined, owner: data?.id, error };
  }
  if (kind === "job") {
    const { data, error } = await supabase.from("jobs").select("title, poster_id").eq("id", id).maybeSingle();
    return { name: data?.title, owner: data?.poster_id, error };
  }
  const { data, error } = await supabase.from("events").select("title, organiser_id").eq("id", id).maybeSingle();
  return { name: data?.title, owner: data?.organiser_id, error };
}
