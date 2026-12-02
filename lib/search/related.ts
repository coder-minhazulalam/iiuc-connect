/**
 * True when a search matched no words at all and every result is there only because its meaning is
 * close (D-052). Such results must not be counted as matches: for nonsense, the closest person is
 * still returned. Word matches are ranked first, so the first row of the first page decides.
 * A higher similarity floor was not used: on the labelled evaluation it cannot remove noise without
 * losing about half of the real meaning matches (docs/evidence/2026-12-02_semantic_centred_eval.txt).
 */
export function onlyRelated(query: string, page: number, rows: readonly object[]): boolean {
  const first = rows[0] as { match_kind?: string } | undefined;
  return query.trim() !== "" && page === 1 && first?.match_kind === "meaning";
}
