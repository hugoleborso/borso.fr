import { describe, expect, it } from 'vitest';
import { selectWatchLabelKey } from './watchers.core';

// @FollowsBlueprint test-pure-unit
describe('selectWatchLabelKey', () => {
  it('tells a spectator they watch, and a player how many do', () => {
    expect(selectWatchLabelKey(true, 0)).toBe('spectating');
    expect(selectWatchLabelKey(true, 2)).toBe('spectating');
    expect(selectWatchLabelKey(false, 1)).toBe('spectators');
    expect(selectWatchLabelKey(false, 0)).toBeNull();
  });
});
