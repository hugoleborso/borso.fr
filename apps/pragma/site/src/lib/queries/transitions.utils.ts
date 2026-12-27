/** @Feature transitions */

interface TransitionPair {
  readonly songAId: string;
  readonly songBId: string;
}

function isSamePair(row: TransitionPair, songAId: string | undefined, songBId: string): boolean {
  return row.songAId === songAId && row.songBId === songBId;
}

// @FollowsBlueprint utils-pure-module
export function findStoredComment(
  rows: readonly (TransitionPair & { readonly comment: string })[],
  songAId: string | undefined,
  songBId: string,
): string | null {
  return rows.find((row) => isSamePair(row, songAId, songBId))?.comment ?? null;
}

// @FollowsBlueprint utils-pure-module
export function findTransitionNote(
  rows: readonly (TransitionPair & { readonly comment: string })[],
  songAId: string | undefined,
  songBId: string,
): string {
  return findStoredComment(rows, songAId, songBId) ?? '';
}
