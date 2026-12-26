/** @Feature shell */

export interface HeaderFoldInput {
  readonly isFolded: boolean;
  readonly scrolledPx: number;
  readonly scrollRoomPx: number;
  readonly headerHeightPx: number;
}

const FOLD_AFTER_PX = 8;

// @FollowsBlueprint core-decision
export function shouldFoldHeader({
  isFolded,
  scrolledPx,
  scrollRoomPx,
  headerHeightPx,
}: HeaderFoldInput): boolean {
  if (isFolded) return scrolledPx > 0;
  const isStillScrolledOnceFolded = scrollRoomPx > headerHeightPx + FOLD_AFTER_PX;
  return isStillScrolledOnceFolded && scrolledPx > FOLD_AFTER_PX;
}
