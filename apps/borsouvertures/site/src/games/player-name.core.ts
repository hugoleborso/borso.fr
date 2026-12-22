const PLAYER_NAME_PATTERN = /^[\w-]{2,30}$/;

// @FollowsBlueprint core-decision
export function isPlayerNameWellFormed(playerName: string): boolean {
  return PLAYER_NAME_PATTERN.test(playerName);
}

export function isSamePlayer(playerName: string, otherName: string): boolean {
  return playerName.toLowerCase() === otherName.toLowerCase();
}
