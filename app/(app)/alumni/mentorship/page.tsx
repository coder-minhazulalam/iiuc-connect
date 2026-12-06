import type { Metadata } from "next";
import Link from "next/link";

import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Alumni Mentorship Hub" };

export default function AlumniMentorshipHubPage() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
      <PageHeader
        motif="meet"
        title="Alumni Mentorship Hub"
        description="Manage your mentor availability, review incoming student requests, and guide active mentees."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/alumni/mentorship/requests" className="no-underline">
          <Card interactive className="flex h-full flex-col gap-2">
            <Icon name="bell" className="size-6 text-accent" />
            <h2 className="text-lg font-extrabold text-ink">Incoming Requests</h2>
            <p className="text-sm text-muted">
              Accept or decline 1:1 mentorship requests from IIUC students.
            </p>
          </Card>
        </Link>

        <Link href="/alumni/mentorship/mentees" className="no-underline">
          <Card interactive className="flex h-full flex-col gap-2">
            <Icon name="users" className="size-6 text-accent" />
            <h2 className="text-lg font-extrabold text-ink">Active Mentees</h2>
            <p className="text-sm text-muted">
              View scheduled sessions and track mentee progress.
            </p>
          </Card>
        </Link>

        <Link href="/alumni/mentorship/availability" className="no-underline">
          <Card interactive className="flex h-full flex-col gap-2">
            <Icon name="clock" className="size-6 text-accent" />
            <h2 className="text-lg font-extrabold text-ink">Availability &amp; Settings</h2>
            <p className="text-sm text-muted">
              Configure your weekly mentorship windows and expertise areas.
            </p>
          </Card>
        </Link>
      </div>
    </div>
  );
}
