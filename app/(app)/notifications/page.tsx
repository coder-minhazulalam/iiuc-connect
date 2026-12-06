import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LinkButton } from "@/components/ui/button";
import { Alert, EmptyState, Skeleton } from "@/components/ui/feedback";
import { PushOptInBanner } from "@/components/shell/push-notifier";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { formatDhaka } from "@/lib/mentorship/time";
import { notificationText } from "@/lib/notifications/text";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/ui/cn";

import { deleteNotification, markAllRead, openNotification } from "./actions";

export const metadata: Metadata = { title: "Notifications" };

// Fixed messages looked up by code, so nothing from the URL is shown as text.
const NOTICES = {
  allread: "Everything is marked as read.",
  deleted: "Notification deleted.",
} as const;

const DESCRIPTION = "What changed on your verification, sessions, jobs and events. All times are Bangladesh time.";

export default function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  return (
    <Suspense fallback={<NotificationsSkeleton />}>
      <Notifications searchParams={searchParams} />
    </Suspense>
  );
}

function NotificationsSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader motif="ripple" title="Notifications" description={DESCRIPTION} />
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-24 rounded-2xl" />
      ))}
    </div>
  );
}

async function Notifications({
  searchParams,
}: Pick<PageProps<"/notifications">, "searchParams">) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/sign-in?next=/notifications");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, kind, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) console.error("notifications page failed:", error.code);

  const rows = data ?? [];
  const unread = rows.filter((n) => n.read_at === null).length;
  const noticeKey = (Object.keys(NOTICES) as (keyof typeof NOTICES)[]).find(
    (key) => params[key] !== undefined,
  );

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader motif="ripple"
        title="Notifications"
        description={DESCRIPTION}
        actions={
          unread > 0 ? (
            <form action={markAllRead}>
              <button type="submit" className="button button-quiet">
                <Icon name="check" />
                Mark all as read
              </button>
            </form>
          ) : undefined
        }
      />

      {noticeKey ? <Alert tone="success">{NOTICES[noticeKey]}</Alert> : null}
      {params.problem !== undefined ? (
        <Alert tone="danger">That did not work. Reload the page and try again.</Alert>
      ) : null}

      <PushOptInBanner />

      {error ? (
        <Alert tone="danger">We could not load this. Reload the page.</Alert>
      ) : rows.length === 0 ? (
        <>
          <EmptyState
            icon="bell"
            title="Nothing yet."
            description="You will see your verification, session requests, job applications and events here."
            action={
              <LinkButton href="/directory" variant="quiet" icon="arrow-right">
                Find a mentor
              </LinkButton>
            }
          />
          <div className="cascade grid gap-4 sm:grid-cols-2">
            {(
              [
                ["Mentoring", "calendar", ["request_received", "request_accepted", "request_declined", "request_expired"]],
                ["Jobs", "briefcase", ["application_received", "application_shortlisted", "application_rejected"]],
              ] as const
            ).map(([title, icon, kinds]) => (
              <section key={title} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5">
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <Icon name={icon} className="size-5 text-brand" />
                  {title}
                </h2>
                <ul className="flex flex-col gap-2 text-sm text-muted">
                  {kinds.map((kind) => (
                    <li key={kind} className="rounded-lg bg-background px-3 py-2">
                      {notificationText(kind)}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((n) => {
            const isUnread = n.read_at === null;
            const icon = n.kind.startsWith("application") ? "briefcase" : n.kind.startsWith("verification") ? "shield-check" : "calendar";
            return (
              <li
                key={n.id}
                className={cn(
                  "flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:p-5",
                  isUnread ? "border-brand/40 bg-surface-2" : "border-border bg-surface",
                )}
              >
                <span
                  className={cn(
                    "flex size-11 shrink-0 items-center justify-center rounded-full",
                    isUnread ? "beacon bg-accent text-on-brand" : "bg-surface-2 text-muted",
                  )}
                >
                  <Icon name={icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={isUnread ? "font-bold" : undefined}>
                    {isUnread ? <span className="sr-only">Unread: </span> : null}
                    {notificationText(n.kind)}
                  </p>
                  <p className="mt-0.5 text-sm text-muted">{formatDhaka(n.created_at)}</p>
                </div>
                <div className="flex gap-2">
                  <form action={openNotification}>
                    <input type="hidden" name="notificationId" value={n.id} />
                    <button type="submit" className="button button-primary min-h-11 px-4 text-sm">
                      Open
                    </button>
                  </form>
                  <form action={deleteNotification}>
                    <input type="hidden" name="notificationId" value={n.id} />
                    <button type="submit" className="button button-quiet min-h-11 px-4 text-sm">
                      Delete
                    </button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
