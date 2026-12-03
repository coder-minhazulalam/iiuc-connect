"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentAdmin } from "@/lib/auth/admin";
import { DIRECTORY_MAX_BYTES, parseDirectoryCsv } from "@/lib/groups/directory-csv";
import type { DirectoryFormState } from "@/lib/groups/form-state";
import { BATCH } from "@/lib/groups/section";
import { createClient } from "@/lib/supabase/server";

const PAGE = "/admin/directory";
const error = (message: string, faults?: string[]): DirectoryFormState => ({ status: "error", message, faults });

const countsSchema = z.object({
  added: z.number(),
  changed: z.number(),
  unchanged: z.number(),
  confirmed: z.number(),
  attention: z.number(),
});

/** The file is read in memory and not stored. The database checks every row again. */
export async function importDirectory(
  _previous: DirectoryFormState,
  formData: FormData,
): Promise<DirectoryFormState> {
  if (!(await getCurrentAdmin())) redirect("/dashboard");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return error("Choose the CSV file.");
  if (file.size > DIRECTORY_MAX_BYTES) return error("The file is larger than 1 MB.");

  const parsed = parseDirectoryCsv(await file.text());
  if (!parsed.ok) return error("Nothing was saved. Fix these and upload the file again.", parsed.errors);

  const supabase = await createClient();
  const { data, error: failed } = await supabase.rpc("import_student_directory", { p_rows: parsed.rows });
  const counts = countsSchema.safeParse(data);
  if (failed || !counts.success) {
    console.error("directory import failed:", failed?.code ?? "unexpected result");
    return error("We could not save the directory. Nothing changed. Try again.");
  }

  revalidatePath(PAGE);
  const c = counts.data;
  return {
    status: "done",
    message: `${c.added} added, ${c.changed} changed, ${c.unchanged} unchanged. Sections confirmed: ${c.confirmed}. To look at below: ${c.attention}.`,
  };
}

export async function applyPlacement(
  _previous: DirectoryFormState,
  formData: FormData,
): Promise<DirectoryFormState> {
  if (!(await getCurrentAdmin())) redirect("/dashboard");

  const userId = z.uuid().safeParse(formData.get("userId"));
  if (!userId.success) return error("Refresh the page and try again.");

  const supabase = await createClient();
  const { error: failed } = await supabase.rpc("apply_directory_placement", { p_user_id: userId.data });
  if (failed) {
    if (failed.code === "42501") return error("This is your own account, so another admin must do it.");
    if (failed.code === "22023") return error("The directory no longer holds this member. Refresh the page.");
    console.error("placement failed:", failed.code);
    return error("We could not save this. Nothing changed. Try again.");
  }
  revalidatePath(PAGE);
  return { status: "done", message: "Saved." };
}

const batchSchema = z.object({
  userId: z.uuid({ error: "Choose a member." }),
  batch: z.string().trim().regex(BATCH, { error: "Enter the batch number only, for example 55." }),
  reason: z
    .string()
    .trim()
    .min(5, { error: "Write the reason, in a few words." })
    .max(500, { error: "Use 500 characters or fewer." }),
});

export async function correctBatch(
  _previous: DirectoryFormState,
  formData: FormData,
): Promise<DirectoryFormState> {
  if (!(await getCurrentAdmin())) redirect("/dashboard");

  const parsed = batchSchema.safeParse(
    Object.fromEntries(["userId", "batch", "reason"].map((f) => [f, formData.get(f) ?? ""])),
  );
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Check the form and try again.");

  const supabase = await createClient();
  const { error: failed } = await supabase.rpc("correct_batch", {
    p_user_id: parsed.data.userId,
    p_batch: parsed.data.batch,
    p_reason: parsed.data.reason,
  });
  if (failed) {
    if (failed.code === "42501") return error("This is your own account, so another admin must do it.");
    if (failed.code === "22023") {
      return error("The directory holds this student. Upload a corrected row instead.");
    }
    console.error("batch correction failed:", failed.code);
    return error("We could not save this. Nothing changed. Try again.");
  }
  revalidatePath(PAGE);
  return { status: "done", message: "Batch corrected." };
}
