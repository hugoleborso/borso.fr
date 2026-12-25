import { describe, expect, it } from 'vitest';
import { hasNoDuplicate, isEveryEntryNamed } from './setlists.schema.utils';

// @FollowsBlueprint test-pure-unit
describe('hasNoDuplicate', () => {
  it('refuses an identifier named twice', () => {
    expect(hasNoDuplicate(['a', 'b'])).toBe(true);
    expect(hasNoDuplicate(['a', 'a'])).toBe(false);
  });
});

describe('isEveryEntryNamed', () => {
  it('takes no identifier at all, or one per song', () => {
    expect(isEveryEntryNamed({ songIds: ['a', 'b'] })).toBe(true);
    expect(isEveryEntryNamed({ songIds: ['a', 'b'], entryIds: ['1', '2'] })).toBe(true);
    expect(isEveryEntryNamed({ songIds: ['a', 'b'], entryIds: ['1'] })).toBe(false);
  });
});
