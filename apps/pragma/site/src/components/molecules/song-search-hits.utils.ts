/** @Feature setlists */

// @FollowsBlueprint utils-pure-module
export function isServiceTitleShown(hitCount: number, isCutOff: boolean): boolean {
  return hitCount > 0 || isCutOff;
}

interface HitWaits {
  readonly isDisabled: boolean;
  readonly songsBeingCreated: readonly string[];
}

export function isHitHeld(waits: HitWaits, song: string): boolean {
  return waits.isDisabled || waits.songsBeingCreated.includes(song);
}
