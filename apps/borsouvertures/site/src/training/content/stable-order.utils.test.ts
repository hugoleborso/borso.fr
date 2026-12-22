import { describe, expect, it } from 'vitest';
import { sortByStableOrder } from './stable-order.utils';

function buildItems() {
  return ['fork', 'pin', 'skewer', 'battery'].map((id) => ({ id }));
}

// @FollowsBlueprint test-pure-unit
describe('sortByStableOrder', () => {
  it('gives the same order each time for one key', () => {
    expect(sortByStableOrder(buildItems(), 'a').map((item) => item.id)).toEqual([
      'battery',
      'skewer',
      'pin',
      'fork',
    ]);
  });

  it('gives another order for another key', () => {
    expect(sortByStableOrder(buildItems(), 'word-fork').map((item) => item.id)).toEqual([
      'battery',
      'pin',
      'skewer',
      'fork',
    ]);
  });

  it('does not depend on the order the items come in', () => {
    expect(sortByStableOrder(buildItems().toReversed(), 'a')).toEqual(
      sortByStableOrder(buildItems(), 'a'),
    );
  });

  it('leaves the list it was given untouched', () => {
    const unsortedLetters = buildItems();
    sortByStableOrder(unsortedLetters, 'a');
    expect(unsortedLetters).toEqual(buildItems());
  });
});
