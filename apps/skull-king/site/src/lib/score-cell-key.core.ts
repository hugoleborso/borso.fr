// @FollowsBlueprint core-decision
export function scoreCellKey(roundNumber: number, playerId: string): string {
  return `${String(roundNumber)}:${playerId}`;
}
