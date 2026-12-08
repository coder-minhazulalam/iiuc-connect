"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function toggleMentorshipOpen(
  nextOpen: boolean,
): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in first." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("affiliation")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.affiliation !== "alumni") {
    return { ok: false, error: "Only alumni profiles can enable mentorship." };
  }

  const { error } = await supabase.from("mentor_profiles").upsert(
    {
      id: user.id,
      accepting_requests: nextOpen,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );

  if (error) {
    return { ok: false, error: "Could not update mentorship status." };
  }

  revalidatePath("/profile");
  revalidatePath("/directory");
  revalidatePath("/Network");
  revalidatePath("/mentors");
  revalidatePath("/admin/verifications");
  revalidatePath(`/members/${user.id}`);
  revalidatePath("/sessions");
  return { ok: true };
}
