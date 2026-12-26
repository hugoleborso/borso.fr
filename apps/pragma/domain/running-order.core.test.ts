import { describe, expect, it } from 'vitest';
import { placeIdAfter } from './running-order.core';

// @FollowsBlueprint test-pure-unit
describe('placeIdAfter', () => {
  it.each([
    ['after the last item it followed', ['a', 'b', 'c', 'n'], ['a', 'b'], ['a', 'b', 'n', 'c']],
    ['after an item it followed that came back', ['z', 'a', 'c', 'n'], ['a'], ['z', 'a', 'n', 'c']],
    ['after the ones left when one is gone', ['a', 'c'], ['a', 'gone'], ['a', 'n', 'c']],
    ['first when it followed nothing', ['a', 'n'], [], ['n', 'a']],
  ])('places the id %s', (_name, ids, precedingIds, placed) => {
    expect(placeIdAfter(ids, 'n', precedingIds)).toEqual(placed);
  });
});
