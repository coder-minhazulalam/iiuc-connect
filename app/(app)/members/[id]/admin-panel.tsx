import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/ui/format";

import { NoteForm } from "../../note-form";

import { liftSuspension, suspendMember } from "./admin-actions";

/** For admins only: suspend or lift, and what was done before. Row Level Security hides the record from others. */
export async function AdminPanel({ userId, name, suspended }: { userId: string; name: string; suspended: boolean }) {
  const supabase = await createClient();
  const { data: record, error } = await supabase
    .from("suspensions")
    .select("id, action, reason, created_at, actor:profiles!suspensions_actor_id_fkey(full_name)")
    .eq("user_id", userId)
    .order("id", { ascending: false })
    .limit(20);

  return (
    <section
      aria-labelledby="admin-heading"
      className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-6 sm:p-8 lg:col-start-2"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="admin-heading" className="text-2xl font-extrabold">
          For admins
        </h2>
        {suspended ? <Badge tone="danger">Suspended</Badge> : null}
      </div>

      {suspended ? (
        <>
          <p className="text-muted">
            Lifting gives back what this member was before. Cancelled sessions and events do not come back; a graduate
            can open their jobs again.
          </p>
          <NoteForm
            key="lift"
            action={liftSuspension}
            id={userId}
            label="Why it is lifted"
            hint="Kept in the record. Only admins read it."
            button="Lift the suspension"
            about={name}
          />
        </>
      ) : (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 font-semibold underline underline-offset-4">
            Suspend this member
          </summary>
          <div className="mt-3 flex flex-col gap-4">
            <p className="text-muted">
              They are shut out at once and nobody finds them. Their open requests, coming sessions and events are
              cancelled, the other people are told, and their jobs are closed. You can lift it later.
            </p>
            <NoteForm
              key="suspend"
              action={suspendMember}
              id={userId}
              label="Reason"
              hint="The member reads this. Name nobody who complained."
              button="Suspend this member"
              about={name}
              danger
            />
          </div>
        </details>
      )}

      {error ? (
        <Alert tone="danger">We could not load the record. Refresh the page to try again.</Alert>
      ) : record.length > 0 ? (
        <div className="flex flex-col gap-3 border-t border-border pt-5">
          <h3 className="font-bold">Record</h3>
          <ul className="flex flex-col gap-4">
            {record.map((step) => (
              <li key={step.id}>
                <p className="font-semibold">
                  {step.action === "suspended" ? "Suspended" : "Lifted"} on {formatDay(step.created_at)} by{" "}
                  {step.actor?.full_name || "an admin who has left"}
                </p>
                <p className="break-words whitespace-pre-line text-muted">{step.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
