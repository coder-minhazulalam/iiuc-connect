"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { deleteMessage, type DeleteFormState } from "@/lib/auth/delete-account";
import { signInSchema } from "@/lib/auth/schemas";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/** The database checks the password and counts the wrong ones. */
export async function deleteAccount(_previous: DeleteFormState, formData: FormData): Promise<DeleteFormState> {
  if (!(await getCurrentUser())) redirect("/sign-in?next=/profile/delete");

  const password = signInSchema.shape.password.safeParse(formData.get("password"));
  if (!password.success) {
    return { status: "error", message: password.error.issues[0]?.message ?? "Enter your password." };
  }

  const supabase = await createClient();
  // Two calls on purpose: the try is counted before anything depends on it.
  const tried = await supabase.rpc("try_my_password", { p_password: password.data });
  const { data, error } = tried.error ? { data: null, error: tried.error } : await supabase.rpc("delete_my_account");
  if (data !== "deleted") {
    const { known, text } = deleteMessage(error ? error.message : data);
    if (!known) console.error("delete account failed:", error?.code);
    return { status: "error", message: text };
  }

  // The session went with the account, so there is nobody left to sign out: only the cookies remain.
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (name.startsWith("sb-")) jar.delete(name);
  }
  redirect("/sign-in?notice=deleted");
}
