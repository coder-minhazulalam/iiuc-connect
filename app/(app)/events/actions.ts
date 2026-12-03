"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import type { EventField, EventFormState } from "@/lib/events/form-state";
import { eventMessage, isExpectedRefusal } from "@/lib/events/messages";
import { changeSchema, eventSchema } from "@/lib/events/schemas";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.uuid();

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/events");
  return user;
}

const FIELDS = [
  "type", "title", "description", "topic", "speaker", "startsAt", "endsAt", "place", "link", "seats", "audience",
] as const satisfies readonly EventField[];

function read(formData: FormData) {
  const raw = Object.fromEntries(FIELDS.map((f) => [f, formData.get(f)]));
  const values: EventFormState["values"] = {};
  for (const field of FIELDS) {
    const value = raw[field];
    if (typeof value === "string") values[field] = value.slice(0, 3100);
  }
  return { raw, values };
}

function invalid(error: z.ZodError, values: EventFormState["values"]): EventFormState {
  return {
    status: "error",
    message: "Some details need fixing. Check the fields marked below.",
    fieldErrors: z.flattenError(error).fieldErrors as EventFormState["fieldErrors"],
    values,
  };
}

function refused(action: string, error: { code: string; message: string }, values: EventFormState["values"]): EventFormState {
  if (!isExpectedRefusal(error.message)) console.error(`${action} failed:`, error.code);
  return { status: "error", message: eventMessage(error.message, "We could not save this. Nothing changed. Try again."), values };
}

export async function createEvent(_previous: EventFormState, formData: FormData): Promise<EventFormState> {
  await requireUser();
  const { raw, values } = read(formData);
  const parsed = eventSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_event", parsed.data);
  if (error) return refused("create event", error, values);
  redirect(`/events/${data}?created=1`);
}

export async function changeEvent(_previous: EventFormState, formData: FormData): Promise<EventFormState> {
  await requireUser();
  const id = idSchema.safeParse(formData.get("eventId"));
  if (!id.success) redirect("/events");
  const { raw, values } = read(formData);
  const parsed = changeSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_event", { p_event: id.data, ...parsed.data });
  if (error) return refused("change event", error, values);
  redirect(`/events/${id.data}?changed=1`);
}

export async function cancelEvent(_previous: EventFormState, formData: FormData): Promise<EventFormState> {
  await requireUser();
  const id = idSchema.safeParse(formData.get("eventId"));
  if (!id.success) redirect("/events");
  const note = String(formData.get("note") ?? "").slice(0, 500);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_event", { p_event: id.data, p_note: note });
  if (error) return refused("cancel event", error, { note });
  redirect(`/events/${id.data}?cancelled=1`);
}

/** Going, or a place in the waiting list. Plain form posts, so they work before the page's script has loaded. */
export async function joinEvent(formData: FormData) {
  await requireUser();
  const id = idSchema.safeParse(formData.get("eventId"));
  if (!id.success) redirect("/events");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_event", { p_event: id.data });
  if (error && !isExpectedRefusal(error.message)) console.error("join event failed:", error.code);
  redirect(`/events/${id.data}?${error ? "problem" : data === "going" ? "joined" : "queued"}=1`);
}

export async function leaveEvent(formData: FormData) {
  await requireUser();
  const id = idSchema.safeParse(formData.get("eventId"));
  if (!id.success) redirect("/events");
  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_event", { p_event: id.data });
  if (error && !isExpectedRefusal(error.message)) console.error("leave event failed:", error.code);
  redirect(`/events/${id.data}?${error ? "problem" : "leftevent"}=1`);
}
