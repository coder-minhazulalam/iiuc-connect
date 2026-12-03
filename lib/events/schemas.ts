import { z } from "zod";

import { isHttpsLink } from "@/lib/mentorship/time";

import { EVENT_TYPES, fromDhakaInput } from "./format";

export const AUDIENCES = ["community", "batch", "section"] as const;

const WEEK_MS = 7 * 86_400_000;

const text = (what: string, min: number, max: number) =>
  z
    .string({ error: what })
    .trim()
    .min(1, { error: what })
    .min(min, { error: `Use at least ${min} characters.` })
    .max(max, { error: `Use ${max} characters or fewer.` });

/** An optional box: a missing or empty one is undefined, so the database uses its default. */
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Use ${max} characters or fewer.` })
    .nullish()
    .transform((value) => value || undefined);

const time = (what: string) =>
  z.string({ error: what }).transform((value, ctx) => {
    const iso = fromDhakaInput(value);
    if (!iso) {
      ctx.addIssue({ code: "custom", message: what });
      return z.NEVER;
    }
    return iso;
  });

/** What may still change after approval. */
const changing = {
  startsAt: time("Choose when it starts."),
  endsAt: time("Choose when it ends."),
  place: optional(200),
  link: optional(300).refine((value) => value === undefined || isHttpsLink(value), {
    error: "Use a full address that starts with https://",
  }),
  seats: z
    .string()
    .trim()
    .nullish()
    .transform((value) => value || undefined)
    .refine((value) => value === undefined || (/^[0-9]{1,4}$/.test(value) && Number(value) >= 1 && Number(value) <= 1000), {
      error: "Use a whole number from 1 to 1000, or leave it empty.",
    })
    .transform((value) => (value === undefined ? undefined : Number(value))),
};

type Changing = { startsAt: string; endsAt: string; place?: string; link?: string; seats?: number };

function checkChanging(value: Changing, ctx: z.RefinementCtx) {
  const length = Date.parse(value.endsAt) - Date.parse(value.startsAt);
  if (length <= 0) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "It must end after it starts." });
  if (length > WEEK_MS) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "It can last 7 days at most." });
  if (!value.place && !value.link) {
    ctx.addIssue({ code: "custom", path: ["place"], message: "Give a place, an online link, or both." });
  }
}

const changedArgs = (value: Changing) => ({
  p_starts_at: value.startsAt,
  p_ends_at: value.endsAt,
  ...(value.place ? { p_place: value.place } : {}),
  ...(value.link ? { p_link: value.link } : {}),
  ...(value.seats ? { p_seats: value.seats } : {}),
});

/** A new event. The output is what the database function `create_event` takes. */
export const eventSchema = z
  .object({
    type: z.enum(EVENT_TYPES, { error: "Choose what kind of event it is." }),
    title: text("Give it a title.", 3, 120),
    description: text("Say what will happen.", 20, 3000),
    topic: optional(120),
    speaker: optional(120),
    audience: z.enum(AUDIENCES, { error: "Choose who it is for." }),
    ...changing,
  })
  .superRefine((value, ctx) => {
    checkChanging(value, ctx);
    if (value.type !== "workshop") return;
    if ((value.topic ?? "").length < 2) ctx.addIssue({ code: "custom", path: ["topic"], message: "Say what the workshop teaches." });
    if ((value.speaker ?? "").length < 2) ctx.addIssue({ code: "custom", path: ["speaker"], message: "Say who runs it." });
  })
  .transform((value) => ({
    p_type: value.type,
    p_title: value.title,
    p_description: value.description,
    p_audience: value.audience,
    ...(value.type === "workshop" ? { p_topic: value.topic, p_speaker: value.speaker } : {}),
    ...changedArgs(value),
  }));

/** A change to an approved event: the argument object of `update_event`, without the event. */
export const changeSchema = z.object(changing).superRefine(checkChanging).transform(changedArgs);
