import Link from "next/link";

import type { ReportKind } from "@/lib/moderation/report";

/** The quiet way in to the report form, at the end of a member, job, event, request or session. */
export function ReportLink({ kind, id, about, label }: { kind: ReportKind; id: string; about?: string; label?: string }) {
  return (
    <Link
      href={`/report/${kind}/${id}`}
      prefetch={false}
      className="inline-flex min-h-11 items-center self-start text-sm text-muted"
    >
      {label ?? `Report this ${kind}`}
      {about ? <span className="sr-only">: {about}</span> : null}
    </Link>
  );
}
