import type { Metadata } from "next";
import Link from "next/link";

import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Student Mentorship Hub" };

export default function StudentMentorshipHubPage() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
      <PageHeader
        motif="meet"
        title="Student Mentorship Hub"
        description="Find verified IIUC CSE alumni mentors, submit structured mentorship requests, and track your sessions."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/student/mentorship/find" className="no-underline">
          <Card interactive className="flex h-full flex-col gap-2">
            <Icon name="search" className="size-6 text-accent" />
            <h2 className="text-lg font-extrabold text-ink">Find &amp; Filter Mentors</h2>
            <p className="text-sm text-muted">
              Browse alumni marked Open to Mentor across CSE tech industries.
            </p>
          </Card>
        </Link>

        <Link href="/student/mentorship/requests" className="no-underline">
          <Card interactive className="flex h-full flex-col gap-2">
            <Icon name="clock" className="size-6 text-accent" />
            <h2 className="text-lg font-extrabold text-ink">Track Sent Requests</h2>
            <p className="text-sm text-muted">
              Check pending, accepted, or scheduled 1:1 mentoring requests.
            </p>
          </Card>
        </Link>

        <Link href="/messages" className="no-underline">
          <Card interactive className="flex h-full flex-col gap-2">
            <Icon name="message" className="size-6 text-accent" />
            <h2 className="text-lg font-extrabold text-ink">Batch Messenger</h2>
            <p className="text-sm text-muted">
              Connect with peers and discuss mentorship topics in your batch group.
            </p>
          </Card>
        </Link>
      </div>
    </div>
  );
}
