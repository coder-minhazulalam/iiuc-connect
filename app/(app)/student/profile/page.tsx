import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/feedback";

import { ProfileView } from "../../profile/profile-view";

export const metadata: Metadata = { title: "Student Profile" };

export default function StudentProfilePage({
  searchParams,
}: PageProps<"/student/profile">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-7xl rounded-2xl" />}>
      <StudentProfileContent searchParams={searchParams} />
    </Suspense>
  );
}

async function StudentProfileContent({
  searchParams,
}: Pick<PageProps<"/student/profile">, "searchParams">) {
  const params = await searchParams;
  return (
    <ProfileView
      edit={params.edit === "1"}
      saved={params.saved === "1"}
    />
  );
}
