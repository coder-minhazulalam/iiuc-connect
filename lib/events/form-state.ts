/** Shared by the event forms and the server actions behind them. */
export type EventField =
  | "type"
  | "title"
  | "description"
  | "topic"
  | "speaker"
  | "startsAt"
  | "endsAt"
  | "place"
  | "link"
  | "seats"
  | "audience"
  | "note";

export type EventFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<EventField, string[]>>;
  /** What the member typed, so a failed attempt does not wipe the form. */
  values?: Partial<Record<EventField, string>>;
};
