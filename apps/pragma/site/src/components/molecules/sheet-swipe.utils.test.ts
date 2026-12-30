import { describe, expect, it } from 'vitest';
import {
  followSwipeDown,
  isSwipeClosable,
  shouldCloseAfterSwipe,
  SWIPE_CLOSE_DISTANCE_PX,
} from './sheet-swipe.utils';

describe('followSwipeDown', () => {
  it('follows the finger downwards', () => {
    expect(followSwipeDown(100, 160)).toBe(60);
  });

  it('never lifts the sheet above where it rests', () => {
    expect(followSwipeDown(100, 40)).toBe(0);
  });
});

describe('shouldCloseAfterSwipe', () => {
  it('closes from the threshold on', () => {
    expect(shouldCloseAfterSwipe(SWIPE_CLOSE_DISTANCE_PX)).toBe(true);
  });

  it('springs back below it', () => {
    expect(shouldCloseAfterSwipe(SWIPE_CLOSE_DISTANCE_PX - 1)).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isSwipeClosable', () => {
  it('holds for a sheet that can be dismissed and closed', () => {
    expect(isSwipeClosable({ isDismissible: true, isCloseDisabled: false })).toBe(true);
    expect(isSwipeClosable({ isDismissible: true, isCloseDisabled: true })).toBe(false);
    expect(isSwipeClosable({ isDismissible: false, isCloseDisabled: false })).toBe(false);
  });
});
