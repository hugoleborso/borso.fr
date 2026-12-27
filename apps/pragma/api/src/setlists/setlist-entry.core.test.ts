import { describe, expect, it } from 'vitest';
import { hasInsertion, planAppend } from './setlist-entry.core';

const KNOWN = { id: 'known', setlistId: 'set' };

// @FollowsBlueprint test-pure-unit
describe('planAppend', () => {
  it('places new entries one after the other from the first free position, keeping a known one', () => {
    const [first, second] = [{ id: 'first' }, { id: undefined }];
    expect(planAppend('set', [first, { id: 'known' }, second], [KNOWN], 4)).toStrictEqual([
      { known: null, inserted: first, position: 4 },
      { known: KNOWN },
      { known: null, inserted: second, position: 5 },
    ]);
  });

  it('refuses the whole append when one identifier belongs to another setlist', () => {
    const elsewhere = { id: 'elsewhere', setlistId: 'other' };
    const given = [{ id: 'known' }, { id: 'elsewhere' }];
    expect(planAppend('set', given, [KNOWN, elsewhere], 0)).toBeNull();
  });
});

describe('hasInsertion', () => {
  it('is true as soon as one entry is new', () => {
    expect(hasInsertion([{ known: KNOWN }, { known: null }])).toBe(true);
    expect(hasInsertion([{ known: KNOWN }])).toBe(false);
  });
});
