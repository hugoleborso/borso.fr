/** @Feature shell */

export interface HeaderScrollReading {
  readonly scrolledPx: number;
  readonly scrollRoomPx: number;
  readonly foldGivesPx: number;
}

export interface FoldParts {
  readonly headerContentTop: number;
  readonly tabsTop: number;
  readonly titleLineHeight: number;
}

const FOLD_AFTER_PX = 8;

// @FollowsBlueprint core-decision
export function shouldFoldHeader(isFolded: boolean, reading: HeaderScrollReading): boolean {
  const { scrolledPx, scrollRoomPx, foldGivesPx } = reading;
  if (isFolded) return scrolledPx > 0;
  const isStillScrolledOnceFolded = scrollRoomPx > foldGivesPx + FOLD_AFTER_PX;
  return isStillScrolledOnceFolded && scrolledPx > FOLD_AFTER_PX;
}

// @FollowsBlueprint core-decision
export function computeHeightGivenByFold(parts: FoldParts): number {
  return parts.tabsTop - parts.headerContentTop - parts.titleLineHeight;
}
