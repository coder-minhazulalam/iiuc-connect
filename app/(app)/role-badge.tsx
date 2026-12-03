import { Icon } from "@/components/ui/icons";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/** Displays the signed-in member's role (Admin with icon, Alumni, or Student) next to Profile. */
export async function RoleBadge() {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("role, affiliation, verification_status")
    .eq("id", user.id)
    .maybeSingle();

  if (!data) return null;

  if (data.role === "admin") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-accent/45 bg-accent/15 px-2.5 py-1 text-xs font-bold text-accent">
        <Icon name="shield-check" className="size-3.5" />
        <span>Admin</span>
      </span>
    );
  }

  const isAlumni = data.affiliation === "alumni" || data.verification_status === "verified_alumni";
  const isStudent = data.affiliation === "student" || data.verification_status === "verified_student";

  if (!isAlumni && !isStudent) return null;

  return (
    <span
      className={
        isAlumni
          ? "inline-flex rounded-full border border-leaf/35 bg-forest/75 px-2.5 py-1 text-xs font-semibold text-leaf-light"
          : "inline-flex rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/90"
      }
    >
      {isAlumni ? "Alumni" : "Student"}
    </span>
  );
}
