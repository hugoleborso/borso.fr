import { describe, expect, it } from 'vitest';
import { rememberLeftRows } from './left-rows.utils';

// @FollowsBlueprint test-pure-unit
describe('rememberLeftRows', () => {
  it('finds a row that left its list, and none that is still there', () => {
    const { findLeft, noteChanges } = rememberLeftRows((row: { id: string }) => row.id);
    noteChanges([
      { type: 'insert', value: { id: 'song-1' } },
      { type: 'delete', value: { id: 'song-2' } },
    ]);
    expect(findLeft('song-1')).toBeUndefined();
    expect(findLeft('song-2')).toEqual({ id: 'song-2' });
  });
});
