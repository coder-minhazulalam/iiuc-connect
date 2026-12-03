/** A CSE section: one letter, and M or F because sections are single-gender. */
export type Section = { letter: string; gender: "M" | "F" };

/** A batch is a plain number: 45, 55. Same rule as the database. */
export const BATCH = /^[1-9][0-9]{0,2}$/;

/** Same rule as the database, after trimming and capitals. */
export const STUDENT_ID = /^[A-Z0-9][A-Z0-9/-]{1,18}[A-Z0-9]$/;

/**
 * Reads "4DM" or "DM". The number is the current semester, which changes every
 * term, so it is dropped: batch 55 1EM and 2EM are the same section.
 */
export function parseSection(input: string): Section | null {
  const [, letter, gender] = /^(?:[0-9]{1,2})?([A-Z])([MF])$/.exec(input.trim().toUpperCase()) ?? [];
  return letter && (gender === "M" || gender === "F") ? { letter, gender } : null;
}

export const sectionCode = (letter: string, gender: string) => `${letter}${gender}`;

export const sectionLabel = (letter: string, gender: string) =>
  `Section ${letter} (${gender === "F" ? "female" : "male"})`;
