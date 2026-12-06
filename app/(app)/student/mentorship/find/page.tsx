import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { CseDirectoryGrid } from "@/app/(app)/directory/cse-directory-grid";

export const metadata: Metadata = { title: "Find Mentors" };

export default function FindMentorsPage() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        motif="network"
        title="Find Mentors"
        description="Filter verified IIUC CSE alumni mentors by tech industry, company, and skills."
        actions={
          <Link
            href="/student/mentorship/requests"
            className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink no-underline hover:border-accent/50"
          >
            Track Sent Requests
          </Link>
        }
      />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
        <CseDirectoryGrid />
      </Suspense>
    </div>
  );
}
