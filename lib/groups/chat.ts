export type GroupGender = "male" | "female";
export type GroupKind = "alumni" | "student";

export type BatchGroupSpec = {
  batch: string;
  gender: GroupGender;
  kind: GroupKind;
  title: string;
};

/**
 * Strictly recommends only the member's exact batch group(s) (40-54 Alumni, 55-65 Student).
 * Never recommends batch >= N+1 or batch <= N-1.
 */
export function recommendBatchGroups(
  rawBatch: string | null | undefined,
  gender?: string | null,
): BatchGroupSpec[] {
  if (!rawBatch) return [];
  const match = rawBatch.trim().match(/\d+/);
  if (!match) return [];
  const num = Number.parseInt(match[0], 10);
  if (Number.isNaN(num) || num < 40 || num > 65) return [];

  const batch = String(num);
  const kind: GroupKind = num <= 54 ? "alumni" : "student";
  const normalizedGender = gender?.toLowerCase();

  if (normalizedGender === "male" || normalizedGender === "female") {
    return [
      {
        batch,
        gender: normalizedGender,
        kind,
        title: `Batch ${batch} · ${normalizedGender === "male" ? "Male" : "Female"} Group`,
      },
    ];
  }

  // If gender is not set yet in student_directory, offer only their exact batch's Male/Female groups.
  return [
    { batch, gender: "male", kind, title: `Batch ${batch} · Male Group` },
    { batch, gender: "female", kind, title: `Batch ${batch} · Female Group` },
  ];
}
