import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/feedback";

import { ProfileView } from "../../profile/profile-view";

export const metadata: Metadata = { title: "Alumni Profile" };

export default function AlumniProfilePage({
  searchParams,
}: PageProps<"/alumni/profile">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-7xl rounded-2xl" />}>
      <AlumniProfileContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AlumniProfileContent({
  searchParams,
}: Pick<PageProps<"/alumni/profile">, "searchParams">) {
  const params = await searchParams;
  return (
    <ProfileView
      edit={params.edit === "1"}
      saved={params.saved === "1"}
    />
  );
}
