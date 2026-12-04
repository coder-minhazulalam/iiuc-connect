import { BATCH, STUDENT_ID, parseSection } from "@/lib/groups/section";

export const MAX_DIRECTORY_ROWS = 5000;
export const DIRECTORY_MAX_BYTES = 1024 * 1024;

const COLUMNS = ["student_id", "full_name", "batch", "section"] as const;
const SHOWN_ERRORS = 20;

/** The shape import_student_directory() takes. */
export type DirectoryRow = {
  student_id: string;
  full_name: string;
  batch: string;
  section_letter: string;
  section_gender: string;
};

type Line = { line: number; cells: string[] };

/** Splits CSV text, honouring quotes. Null when a quote is never closed. */
function split(text: string): Line[] | null {
  const lines: Line[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let start = 1;

  const endLine = () => {
    cells.push(cell);
    if (cells.some((c) => c.trim() !== "")) lines.push({ line: start, cells });
    cells = [];
    cell = "";
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n") line++;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      cells.push(cell);
      cell = "";
    } else if (c === "\n") {
      endLine();
      start = line;
    } else if (c !== "\r") cell += c;
  }
  if (quoted) return null;
  endLine();
  return lines;
}

/** Reads the directory file. Either every row is good, or nothing is returned but the faults. */
export function parseDirectoryCsv(
  text: string,
): { ok: true; rows: DirectoryRow[] } | { ok: false; errors: string[] } {
  const lines = split(text.replace(/^﻿/, ""));
  if (!lines) return { ok: false, errors: ["A quoted value is never closed."] };
  const [header, ...body] = lines;
  if (!header) return { ok: false, errors: ["The file is empty."] };

  const names = header.cells.map((c) => c.trim().toLowerCase());
  const missing = COLUMNS.filter((c) => !names.includes(c));
  if (missing.length > 0) return { ok: false, errors: [`Missing columns: ${missing.join(", ")}.`] };
  if (body.length === 0) return { ok: false, errors: ["The file has no students in it."] };
  if (body.length > MAX_DIRECTORY_ROWS) {
    return { ok: false, errors: [`The file has more than ${MAX_DIRECTORY_ROWS} students. Split it.`] };
  }

  const at = Object.fromEntries(COLUMNS.map((c) => [c, names.indexOf(c)])) as Record<(typeof COLUMNS)[number], number>;
  const seen = new Map<string, number>();
  const errors: string[] = [];
  const rows: DirectoryRow[] = [];

  for (const { line, cells } of body) {
    const get = (c: (typeof COLUMNS)[number]) => (cells[at[c]] ?? "").replace(/\s+/g, " ").trim();
    const studentId = get("student_id").toUpperCase();
    const fullName = get("full_name");
    const batch = get("batch");
    const section = parseSection(get("section"));
    const before = seen.get(studentId);

    if (!STUDENT_ID.test(studentId)) errors.push(`Line ${line}: student ID is missing or not valid.`);
    else if (before) errors.push(`Line ${line}: student ID ${studentId} is already on line ${before}.`);
    else seen.set(studentId, line);
    if (fullName.length < 2 || fullName.length > 120) errors.push(`Line ${line}: name is missing or too long.`);
    if (!BATCH.test(batch)) errors.push(`Line ${line}: batch must be a number such as 55.`);
    if (!section) errors.push(`Line ${line}: section must look like 4DM or DM.`);
    else {
      rows.push({
        student_id: studentId,
        full_name: fullName,
        batch,
        section_letter: section.letter,
        section_gender: section.gender,
      });
    }
  }

  if (errors.length === 0) return { ok: true, rows };
  const more = errors.length - SHOWN_ERRORS;
  return {
    ok: false,
    errors: more > 0 ? [...errors.slice(0, SHOWN_ERRORS), `And ${more} more.`] : errors,
  };
}
