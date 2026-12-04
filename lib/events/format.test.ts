import { describe, expect, it } from "vitest";

import { audienceLabel, eventWhen, fromDhakaInput, seatsLabel, toDhakaInput } from "./format";

describe("Bangladesh time in the form", () => {
  it("reads what the input holds as Bangladesh time", () => {
    expect(fromDhakaInput("2026-12-10T18:30")).toBe("2026-12-10T12:30:00.000Z");
  });
  it("writes a stored time back as the same wall clock", () => {
    expect(toDhakaInput("2026-12-10T12:30:00+00:00")).toBe("2026-12-10T18:30");
  });
  it("crosses midnight the right way", () => {
    expect(toDhakaInput("2026-12-10T20:15:00Z")).toBe("2026-12-11T02:15");
    expect(fromDhakaInput("2026-12-11T02:15")).toBe("2026-12-10T20:15:00.000Z");
  });
  it.each(["", "tomorrow", "2026-12-10", "2026-13-40T10:00", "2026-02-30T10:00", "2026-12-10T25:00", "2026-12-10T18:30Z"])(
    "refuses %j",
    (value) => expect(fromDhakaInput(value)).toBeNull(),
  );
});

describe("eventWhen", () => {
  it("gives the day once when it ends the same day", () => {
    expect(eventWhen("2026-12-10T12:30:00Z", "2026-12-10T14:00:00Z")).toBe("Thu 10 Dec, 6:30 pm to 8:00 pm");
  });
  it("gives both days when it ends on another", () => {
    expect(eventWhen("2026-12-10T12:30:00Z", "2026-12-11T14:00:00Z")).toBe("Thu 10 Dec, 6:30 pm to Fri 11 Dec, 8:00 pm");
  });
});

describe("wording", () => {
  const none = { batch: null, section_letter: null, section_gender: null };
  it("names the audience", () => {
    expect(audienceLabel({ audience: "community", ...none })).toBe("All of CSE");
    expect(audienceLabel({ audience: "batch", ...none, batch: "55" })).toBe("Batch 55");
    expect(audienceLabel({ audience: "section", batch: "55", section_letter: "D", section_gender: "F" })).toBe(
      "Batch 55, Section D (female)",
    );
  });
  it("counts seats", () => {
    expect(seatsLabel(0, null)).toBe("Nobody going yet");
    expect(seatsLabel(1, null)).toBe("1 going");
    expect(seatsLabel(12, 30)).toBe("12 going, 18 seats left");
    expect(seatsLabel(29, 30)).toBe("29 going, 1 seat left");
    expect(seatsLabel(30, 30)).toBe("30 going, full");
  });
});
