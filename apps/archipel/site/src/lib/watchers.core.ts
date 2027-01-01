export type WatchLabelKey = 'spectating' | 'spectators';

// @FollowsBlueprint core-label-key
export function selectWatchLabelKey(
  isSpectating: boolean,
  spectatorCount: number,
): WatchLabelKey | null {
  if (isSpectating) return 'spectating';
  return spectatorCount > 0 ? 'spectators' : null;
}
