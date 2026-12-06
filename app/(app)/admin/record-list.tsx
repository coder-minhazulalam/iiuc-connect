import Link from "next/link";

import { Card } from "@/components/ui/card";
import type { Line } from "@/lib/admin/trail";
import { formatMoment } from "@/lib/ui/format";

/** Lines of the record, read only. `level` keeps the heading order of the page they sit on. */
export function RecordList({ lines, level }: { lines: Line[]; level: "h2" | "h3" }) {
  const Heading = level;
  return (
    <ul className="flex flex-col gap-3">
      {lines.map((line) => (
        <Card as="li" key={line.id} className="flex flex-col gap-1">
          <Heading className="text-base font-bold break-words">{line.title}</Heading>
          <p className="text-sm text-muted">
            <time dateTime={line.at}>{formatMoment(line.at)}</time>
          </p>
          {line.details.map((detail) => (
            <p key={detail} className="text-sm break-words text-muted">
              {detail}
            </p>
          ))}
          {line.note ? <p className="break-words whitespace-pre-line">{line.note}</p> : null}
          {line.memberId || line.eventId ? (
            <p>
              <Link
                href={line.memberId ? `/members/${line.memberId}` : `/events/${line.eventId}`}
                aria-label={`Open the ${line.memberId ? "member" : "event"}: ${line.title}, ${formatMoment(line.at)}`}
                className="inline-flex min-h-11 items-center text-sm"
              >
                Open the {line.memberId ? "member" : "event"}
              </Link>
            </p>
          ) : null}
        </Card>
      ))}
    </ul>
  );
}
