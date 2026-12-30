/** @Feature setlists */

// @FollowsBlueprint utils-pure-module
export function isServiceTitleShown(hitCount: number, isCutOff: boolean): boolean {
  return hitCount > 0 || isCutOff;
}
