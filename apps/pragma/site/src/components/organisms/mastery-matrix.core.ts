/** @Feature mastery */

// @FollowsBlueprint core-decision
export function isMatrixEmpty(members: readonly object[], instruments: readonly object[]): boolean {
  return members.length === 0 || instruments.length === 0;
}
