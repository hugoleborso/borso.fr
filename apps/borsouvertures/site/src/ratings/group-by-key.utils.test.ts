import { describe, expect, it } from 'vitest';
import { groupByKnownKey } from './group-by-key.utils';

// @FollowsBlueprint test-pure-unit
describe('groupByKnownKey', () => {
  it('groups the items of one key in their order and drops the items with no key', () => {
    const groups = groupByKnownKey(['a1', 'b1', '?', 'a2'], (item) =>
      item === '?' ? undefined : item.charAt(0),
    );
    expect([...groups]).toEqual([
      ['a', ['a1', 'a2']],
      ['b', ['b1']],
    ]);
  });
});
