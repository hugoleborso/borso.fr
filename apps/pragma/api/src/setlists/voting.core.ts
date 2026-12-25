export type ScoreWriteIntent = 'remove' | 'store';

// @FollowsBlueprint core-decision
export function selectScoreWriteIntent(points: number): ScoreWriteIntent {
  return points === 0 ? 'remove' : 'store';
}

export function selectTargetSongCount(
  requested: number | null,
  stored: number | null,
): number | null {
  return requested ?? stored;
}

export type WriteOutcome = 'written' | 'missing';

export function selectWriteOutcome(updatedRowCount: number): WriteOutcome {
  return updatedRowCount === 0 ? 'missing' : 'written';
}

export function selectLastScoredAt(
  votesOfMember: readonly { readonly updatedAt?: Date }[],
): string | null {
  const stamps = votesOfMember
    .map((vote) => vote.updatedAt)
    .filter((stamp): stamp is Date => stamp !== undefined);
  if (stamps.length === 0) return null;
  const latest = Math.max(...stamps.map((stamp) => stamp.getTime()));
  return new Date(latest).toISOString();
}
