import { describe, expect, it } from 'vitest';
import { hasRoomForList, keepScreenWithoutKeyboard } from './page-header-room.utils';

describe('hasRoomForList', () => {
  it('holds while a row of the list stays whole between the header and the buttons', () => {
    expect(hasRoomForList({ headerHeight: 291, noticeHeight: 57, screenHeight: 568 })).toBe(true);
    expect(hasRoomForList({ headerHeight: 292, noticeHeight: 57, screenHeight: 568 })).toBe(false);
  });

  it('holds on a page without a header, whatever its height', () => {
    expect(hasRoomForList({ headerHeight: 0, noticeHeight: 57, screenHeight: 100 })).toBe(true);
  });
});

describe('keepScreenWithoutKeyboard', () => {
  const screen = { width: 360, height: 664 };
  const withKeyboard = { width: 360, height: 374 };

  it('keeps the whole screen while a keyboard takes part of it', () => {
    expect(keepScreenWithoutKeyboard(screen, withKeyboard, true)).toBe(screen);
  });

  it('follows a screen that shrinks while nobody types, grows, stays or turns', () => {
    const turned = { width: 664, height: 360 };
    expect(keepScreenWithoutKeyboard(screen, withKeyboard, false)).toBe(withKeyboard);
    expect(keepScreenWithoutKeyboard(withKeyboard, screen, true)).toBe(screen);
    expect(keepScreenWithoutKeyboard(screen, turned, true)).toBe(turned);
    const same = { ...screen };
    expect(keepScreenWithoutKeyboard(screen, same, true)).toBe(same);
  });
});
