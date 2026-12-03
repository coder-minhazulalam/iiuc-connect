import { BATCH } from "@/lib/groups/section";

type Groups = { batch: string | null; section_letter: string | null; section_gender: string | null } | null;

/**
 * Keeps a list to the viewer's own groups. Row Level Security already does this for members, but an
 * admin can read every event, and their lists should show what is for them (as in D-052).
 * The values come from the database; they are checked again because they go into a filter string.
 */
export function audienceFilter(groups: Groups): string {
  const parts = ["audience.eq.community"];
  if (groups?.batch && BATCH.test(groups.batch)) {
    parts.push(`and(audience.eq.batch,batch.eq.${groups.batch})`);
    if (/^[A-Z]$/.test(groups.section_letter ?? "") && /^[MF]$/.test(groups.section_gender ?? "")) {
      parts.push(
        `and(audience.eq.section,batch.eq.${groups.batch},section_letter.eq.${groups.section_letter},section_gender.eq.${groups.section_gender})`,
      );
    }
  }
  return parts.join(",");
}
