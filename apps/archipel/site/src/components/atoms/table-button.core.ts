// @FollowsBlueprint core-decision
export function isPressHeld(isDisabled: boolean, isBusy: boolean): boolean {
  return isDisabled || isBusy;
}
