/** @Feature shell */

const LEAST_ROOM_UNDER_HEADER = 220;

export interface PinnedHeights {
  readonly headerHeight: number;
  readonly noticeHeight: number;
  readonly screenHeight: number;
}

// @FollowsBlueprint utils-pure-module
export function hasRoomForList(heights: PinnedHeights): boolean {
  if (heights.headerHeight === 0) return true;
  const room = heights.screenHeight - heights.noticeHeight - heights.headerHeight;
  return room >= LEAST_ROOM_UNDER_HEADER;
}

export interface ScreenSize {
  readonly width: number;
  readonly height: number;
}

export function keepScreenWithoutKeyboard(
  kept: ScreenSize,
  current: ScreenSize,
  isTyping: boolean,
): ScreenSize {
  const isShrunkByKeyboard =
    isTyping && current.width === kept.width && current.height < kept.height;
  return isShrunkByKeyboard ? kept : current;
}
