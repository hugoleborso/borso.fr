import { describe, expect, it } from 'vitest';
import { isServiceTitleShown } from './song-search-hits.utils';

// @FollowsBlueprint test-pure-unit
describe('isServiceTitleShown', () => {
  it('titles the hits of the music service, and says when it is out of reach', () => {
    expect(isServiceTitleShown(1, false)).toBe(true);
    expect(isServiceTitleShown(0, true)).toBe(true);
    expect(isServiceTitleShown(0, false)).toBe(false);
  });
});
