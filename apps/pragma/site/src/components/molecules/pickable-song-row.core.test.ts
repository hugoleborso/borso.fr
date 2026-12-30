import { describe, expect, it } from 'vitest';
import { describePickableSong } from './pickable-song-row.core';

const SONG = { pickNumber: null, isAlreadyIn: false, isDisabled: false };

// @FollowsBlueprint test-pure-unit
describe('describePickableSong', () => {
  it('locks a song already in the setlist, and every song while the picks are saved', () => {
    expect(describePickableSong(SONG).isLocked).toBe(false);
    expect(describePickableSong({ ...SONG, isAlreadyIn: true }).isLocked).toBe(true);
    expect(describePickableSong({ ...SONG, isDisabled: true }).isLocked).toBe(true);
  });

  it('marks a song that has its place among the picks', () => {
    expect(describePickableSong(SONG).isPicked).toBe(false);
    expect(describePickableSong({ ...SONG, pickNumber: 1 }).isPicked).toBe(true);
  });
});
