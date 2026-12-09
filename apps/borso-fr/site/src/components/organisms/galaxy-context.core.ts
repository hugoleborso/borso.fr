// @FollowsBlueprint core-view-projection
export function isLostContextToRebuildOnceVisible(
  visibilityState: DocumentVisibilityState,
  isContextLost: boolean,
): boolean {
  return visibilityState === 'visible' && isContextLost;
}
