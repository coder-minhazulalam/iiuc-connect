import "server-only";

import { redirect } from "next/navigation";

import { getCurrentAdmin } from "@/lib/auth/admin";
import { noteMessage, noteSchema, type NoteFormState } from "@/lib/moderation/note";
import { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;
type Outcome = PromiseLike<{ error: { message: string; code: string } | null }>;

/** Checks the admin and the words, calls the database and goes to `done`. Shared by every NoteForm action. */
export async function runNote(
  formData: FormData,
  what: string,
  call: (supabase: Client, id: string, reason: string) => Outcome,
  done: (id: string) => string,
): Promise<NoteFormState> {
  // The page checks this too; an action can be called without the page. The database checks again.
  if (!(await getCurrentAdmin())) redirect("/dashboard");

  const typed = String(formData.get("reason") ?? "");
  const parsed = noteSchema.safeParse({ id: formData.get("id"), reason: typed });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      status: "error",
      message: issue?.path[0] === "reason" ? issue.message : "Reload the page and try again.",
      reason: typed,
    };
  }

  const { error } = await call(await createClient(), parsed.data.id, parsed.data.reason);
  if (error) {
    const known = noteMessage(error.message);
    if (!known) console.error(`${what} failed:`, error.code);
    return { status: "error", message: known ?? "We could not save this. Nothing changed. Try again.", reason: typed };
  }
  redirect(done(parsed.data.id));
}
