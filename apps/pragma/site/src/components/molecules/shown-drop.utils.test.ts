import { describe, expect, it } from 'vitest';
import { isSameOrder } from '@domain/setlist-order.core';
import { selectShown } from './shown-drop.utils';

// @FollowsBlueprint test-pure-unit
describe('selectShown', () => {
  const drop = { from: ['a', 'b'], shown: ['b', 'a'] };

  it.each([
    ['the given order when nothing was dropped', null, ['a', 'b'], ['a', 'b']],
    ['the drop until the given order changes', drop, ['a', 'b'], ['b', 'a']],
    ['the given order once it changed', drop, ['a', 'c'], ['a', 'c']],
    ['the given order once it lost a row', drop, ['a'], ['a']],
    ['the given order once it gained a row', drop, ['a', 'b', 'c'], ['a', 'b', 'c']],
  ])('shows %s', (_name, dropped, given, shown) => {
    expect(selectShown(dropped, given, isSameOrder)).toEqual(shown);
  });
});
