import { describe, expect, it } from 'vitest';
import { readEntryAppends } from './entry-appends.store';

// @FollowsBlueprint test-pure-unit
describe('readEntryAppends', () => {
  it('gives each song of a batch one lasting id, and other ones to another batch', () => {
    const first = readEntryAppends('batch-1', ['a', 'b']);
    expect(first.map(({ songId }) => songId)).toEqual(['a', 'b']);
    expect(readEntryAppends('batch-1', ['a', 'b'])).toEqual(first);
    expect(readEntryAppends('batch-2', ['a'])).not.toEqual([first[0]]);
    expect(new Set(first.map(({ temporaryId }) => temporaryId)).size).toBe(2);
  });
});
