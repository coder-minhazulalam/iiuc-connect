import Link from "next/link";

import { Badge, type Tone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { EVENT_TYPE_LABEL, audienceLabel, eventWhen, seatsLabel } from "@/lib/events/format";
import type { Enums, Tables } from "@/types/database.types";

export const EVENT_COLUMNS =
  "id, type, title, topic, speaker, starts_at, ends_at, place, online, seats, audience, batch, section_letter, section_gender, status, going_count";

export type EventRow = Pick<
  Tables<"events">,
  | "id" | "type" | "title" | "topic" | "speaker" | "starts_at" | "ends_at" | "place" | "online" | "seats"
  | "audience" | "batch" | "section_letter" | "section_gender" | "status" | "going_count"
>;

export const EVENT_STATUS: Record<Enums<"event_status">, { text: string; tone: Tone }> = {
  waiting: { text: "Waiting for approval", tone: "warn" },
  approved: { text: "Approved", tone: "brand" },
  rejected: { text: "Not approved", tone: "danger" },
  expired: { text: "Not checked in time", tone: "neutral" },
  cancelled: { text: "Cancelled", tone: "danger" },
};

export const whereLabel = (event: { place: string | null; online: boolean }) =>
  event.place ? (event.online ? `${event.place}, and online` : event.place) : "Online";

/** One event in a list. The whole card is the link. */
export function EventCard({ event, mine }: { event: EventRow; mine?: Enums<"attendance_state"> }) {
  return (
    <Card as="li" interactive className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="ink">{EVENT_TYPE_LABEL[event.type]}</Badge>
        <Badge>{audienceLabel(event)}</Badge>
        {event.status !== "approved" ? (
          <Badge tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].text}</Badge>
        ) : mine ? (
          <Badge tone={mine === "going" ? "brand" : "warn"} icon={mine === "going" ? "check" : "clock"}>
            {mine === "going" ? "Going" : "Waiting list"}
          </Badge>
        ) : null}
      </div>
      <h3 className="text-xl leading-snug font-extrabold break-words">
        <Link href={`/events/${event.id}`} className="font-extrabold text-foreground no-underline after:absolute after:inset-0">
          {event.title}
        </Link>
      </h3>
      {event.topic ? (
        <p className="break-words text-muted">
          {event.topic}, with {event.speaker}
        </p>
      ) : null}
      <p className="flex items-start gap-2 font-semibold">
        <Icon name="calendar" className="mt-0.5 size-5 shrink-0 text-brand" />
        {eventWhen(event.starts_at, event.ends_at)}
      </p>
      <p className="flex items-start gap-2 text-sm text-muted">
        <Icon name="map-pin" className="mt-0.5 size-4 shrink-0" />
        <span className="min-w-0 break-words">{whereLabel(event)}</span>
      </p>
      <p className="flex items-start gap-2 text-sm text-muted tabular-nums">
        <Icon name="users" className="mt-0.5 size-4 shrink-0" />
        {seatsLabel(event.going_count, event.seats)}
      </p>
    </Card>
  );
}
