"use server";

import type { NoteFormState } from "@/lib/moderation/note";
import { runNote } from "@/lib/moderation/run-note";

export async function suspendMember(_previous: NoteFormState, formData: FormData) {
  return runNote(
    formData,
    "suspend member",
    (supabase, id, reason) => supabase.rpc("suspend_member", { p_user: id, p_reason: reason }),
    (id) => `/members/${id}?done=suspend`,
  );
}

export async function liftSuspension(_previous: NoteFormState, formData: FormData) {
  return runNote(
    formData,
    "lift suspension",
    (supabase, id, reason) => supabase.rpc("restore_member", { p_user: id, p_note: reason }),
    (id) => `/members/${id}?done=lift`,
  );
}
