import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/feedback";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

import { ProfileView } from "./profile-view";

export const metadata: Metadata = { title: "Your profile" };

export default function ProfilePage({ searchParams }: PageProps<"/profile">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-7xl rounded-2xl" />}>
      <ProfileRouter searchParams={searchParams} />
    </Suspense>
  );
}

async function ProfileRouter({
  searchParams,
}: Pick<PageProps<"/profile">, "searchParams">) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/sign-in?next=/profile");

  if (params.edit === "1") {
    return <ProfileView edit saved={params.saved === "1"} />;
  }

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, affiliation")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return <ProfileView saved={params.saved === "1"} />;
  }

  if (profile.role === "admin") {
    redirect("/admin/profile");
  }
  if (profile.affiliation === "alumni") {
    redirect(params.saved === "1" ? "/alumni/profile?saved=1" : "/alumni/profile");
  }
  redirect(params.saved === "1" ? "/student/profile?saved=1" : "/student/profile");
}
