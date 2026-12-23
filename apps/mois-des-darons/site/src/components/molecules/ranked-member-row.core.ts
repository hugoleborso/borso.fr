const WHOLE_PERCENT = 100;

// @FollowsBlueprint core-projection
export function selectGaugePercent(points: number, goalPoints: number): number {
  return Math.min(WHOLE_PERCENT, Math.round((points / goalPoints) * WHOLE_PERCENT));
}
