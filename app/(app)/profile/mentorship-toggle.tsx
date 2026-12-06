"use client";

import { useState, useTransition } from "react";

import { toggleMentorshipOpen } from "./mentorship-actions";

export function MentorshipToggle({
  initialOpen,
}: {
  initialOpen: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    const next = !open;
    setOpen(next);
    setError(null);
    startTransition(async () => {
      const res = await toggleMentorshipOpen(next);
      if (!res.ok) {
        setOpen(!next);
        setError(res.error ?? "Failed to update.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-bold text-ink">Mentorship Availability</p>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              open
                ? "bg-accent/15 text-accent"
                : "border border-line bg-bg text-muted"
            }`}
          >
            {open ? "Open to Mentor" : "Off"}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-muted">
          {open
            ? "Students see an 'Open to Mentor' badge on your card and can request sessions."
            : "Turn this on to show the 'Open to Mentor' badge on your profile card."}
        </p>
        {error ? <p className="mt-1 text-xs text-danger">{error}</p> : null}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={open}
        disabled={isPending}
        onClick={handleToggle}
        className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl px-4 text-xs font-semibold transition-colors disabled:opacity-50 ${
          open
            ? "border border-accent/40 bg-accent/15 text-accent hover:bg-accent/25"
            : "bg-accent text-on-brand hover:opacity-90"
        }`}
      >
        {isPending
          ? "Saving..."
          : open
            ? "Turn Off Mentorship"
            : "Turn On Mentorship Open"}
      </button>
    </div>
  );
}
