import { sectionCode } from "@/lib/groups/section";

export type DirectoryMatch =
  | { kind: "missing" }
  | { kind: "match" | "differs"; name: string; batch: string; section: string };

/** How a claim compares with the directory. Names are shown, not compared: spellings vary. */
export function compareWithDirectory(
  claim: { batch: string | null; section: string | null },
  row: { full_name: string; batch: string; section_letter: string; section_gender: string } | undefined,
): DirectoryMatch {
  if (!row) return { kind: "missing" };
  const section = sectionCode(row.section_letter, row.section_gender);
  const same = claim.batch === row.batch && (claim.section === null || claim.section === section);
  return { kind: same ? "match" : "differs", name: row.full_name, batch: row.batch, section };
}
