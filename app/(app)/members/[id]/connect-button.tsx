"use client";

import { useState, useTransition } from "react";

import { Icon } from "@/components/ui/icons";

import { sendConnectionRequest } from "./connect-actions";

export function ConnectButton({
  targetUserId,
  targetName,
  initialStatus = "none",
}: {
  targetUserId: string;
  targetName: string;
  initialStatus?: "none" | "pending" | "accepted";
}) {
  const [status, setStatus] = useState<"none" | "pending" | "accepted">(initialStatus);
  const [isPending, startTransition] = useTransition();

  function handleConnect() {
    if (status !== "none") return;
    setStatus("pending");
    startTransition(async () => {
      await sendConnectionRequest(targetUserId);
    });
  }

  if (status === "accepted") {
    return (
      <span className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-accent/40 bg-accent/15 px-4 py-2 text-sm font-semibold text-accent">
        <Icon name="check" className="size-4" />
        Connected
      </span>
    );
  }

  if (status === "pending") {
    return (
      <span className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-warn/40 bg-warn/10 px-4 py-2 text-sm font-semibold text-warn">
        <Icon name="clock" className="size-4" />
        Connection Requested
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={handleConnect}
      aria-label={`Connect with ${targetName}`}
      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent/60 hover:bg-accent/10 disabled:opacity-50"
    >
      <Icon name="users" className="size-4 text-accent" />
      {isPending ? "Sending..." : "Connect"}
    </button>
  );
}
