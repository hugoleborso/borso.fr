/** @Feature takes */

export interface OrderedTake {
  readonly id: string;
  readonly recordedAt: string;
}

// @FollowsBlueprint utils-pure-module
export function compareTakesNewestFirst(left: OrderedTake, right: OrderedTake): number {
  const byRecordingTime = Date.parse(right.recordedAt) - Date.parse(left.recordedAt);
  if (byRecordingTime !== 0) return byRecordingTime;
  return right.id.localeCompare(left.id);
}

export function countCommentsByTake(
  comments: readonly { readonly takeId: string }[],
): ReadonlyMap<string, number> {
  return comments.reduce(
    (counts, { takeId }) => counts.set(takeId, (counts.get(takeId) ?? 0) + 1),
    new Map<string, number>(),
  );
}
