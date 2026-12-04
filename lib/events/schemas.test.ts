import { describe, expect, it } from "vitest";

import { changeSchema, eventSchema } from "./schemas";

const good = {
  type: "gathering",
  title: "Batch 55 iftar",
  description: "An evening together on campus for everyone.",
  topic: "",
  speaker: "",
  startsAt: "2026-12-10T18:30",
  endsAt: "2026-12-10T20:00",
  place: "Central field",
  link: "",
  seats: "",
  audience: "batch",
};
const faults = (input: object) => {
  const parsed = eventSchema.safeParse(input);
  return parsed.success ? {} : Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message]));
};

describe("eventSchema", () => {
  it("gives the database's arguments", () => {
    expect(eventSchema.parse(good)).toEqual({
      p_type: "gathering",
      p_title: "Batch 55 iftar",
      p_description: "An evening together on campus for everyone.",
      p_starts_at: "2026-12-10T12:30:00.000Z",
      p_ends_at: "2026-12-10T14:00:00.000Z",
      p_audience: "batch",
      p_place: "Central field",
    });
  });
  it("takes a workshop with topic, speaker, link and seats", () => {
    expect(
      eventSchema.parse({
        ...good, type: "workshop", topic: " Git ", speaker: "Nadia Karim", place: "", link: "https://meet.example.com/a", seats: "30",
      }),
    ).toMatchObject({ p_topic: "Git", p_speaker: "Nadia Karim", p_link: "https://meet.example.com/a", p_seats: 30 });
  });
  it("needs a topic and speaker only for a workshop", () => {
    expect(faults({ ...good, type: "workshop" })).toMatchObject({ topic: expect.any(String), speaker: expect.any(String) });
    expect(eventSchema.parse({ ...good, topic: "left over", speaker: "left over" })).not.toHaveProperty("p_topic");
  });
  it("needs a place or a link", () => {
    expect(faults({ ...good, place: "" })).toHaveProperty("place");
  });
  it.each(["http://meet.example.com", "meet.example.com", "https://a:b@example.com", "javascript:alert(1)"])("refuses the link %s", (link) => {
    expect(faults({ ...good, link })).toHaveProperty("link");
  });
  it("needs an end after the start, within 7 days", () => {
    expect(faults({ ...good, endsAt: good.startsAt })).toHaveProperty("endsAt");
    expect(faults({ ...good, endsAt: "2026-12-18T18:30" })).toHaveProperty("endsAt");
  });
  it.each(["0", "1001", "2.5", "many", "-3"])("refuses %s seats", (seats) => {
    expect(faults({ ...good, seats })).toHaveProperty("seats");
  });
  it("refuses an audience or type it does not know", () => {
    expect(faults({ ...good, audience: "everyone" })).toHaveProperty("audience");
    expect(faults({ ...good, type: "party" })).toHaveProperty("type");
  });
  it("says what is missing from an empty form", () => {
    expect(Object.keys(faults({})).sort()).toEqual(["audience", "description", "endsAt", "startsAt", "title", "type"]);
  });
});

describe("changeSchema", () => {
  it("holds only what may change", () => {
    expect(changeSchema.parse({ ...good, seats: "40" })).toEqual({
      p_starts_at: "2026-12-10T12:30:00.000Z",
      p_ends_at: "2026-12-10T14:00:00.000Z",
      p_place: "Central field",
      p_seats: 40,
    });
  });
});
