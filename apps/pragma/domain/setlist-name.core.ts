/** @Feature setlists */

// @FollowsBlueprint core-decision
export function selectSetlistDisplayName(name: string, fallback: string): string {
  return name.trim().length > 0 ? name : fallback;
}
