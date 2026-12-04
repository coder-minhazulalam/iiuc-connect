"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentAdmin } from "@/lib/auth/admin";
import type { EventFormState } from "@/lib/events/form-state";
import { eventMessage, isExpectedRefusal } from "@/lib/events/messages";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ eventId: z.uuid(), decision: z.enum(["approve", "reject"]), note: z.string().max(500) });

export async function decideEvent(_previous: EventFormState, formData: FormData): Promise<EventFormState> {
  // The page checks this too; an action can be called without the page. The database checks again.
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/dashboard");

  const parsed = schema.safeParse({
    eventId: formData.get("eventId"),
    decision: formData.get("decision"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { status: "error", message: "Reload the page and try again." };

  const { eventId, decision, note } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_event", { p_event: eventId, p_approve: decision === "approve", p_note: note });
  if (error) {
    if (!isExpectedRefusal(error.message)) console.error("decide event failed:", error.code);
    return {
      status: "error",
      message: eventMessage(error.message, "We could not save the decision. Nothing changed. Try again."),
      values: { note },
    };
  }
  redirect(`/admin/events?done=${decision}`);
}
