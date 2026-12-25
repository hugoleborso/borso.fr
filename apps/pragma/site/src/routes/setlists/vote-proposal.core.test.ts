import { describe, expect, it } from 'vitest';
import { readTargetSongCount } from './vote-proposal.core';

// @FollowsBlueprint test-pure-unit
describe('readTargetSongCount', () => {
  it('reads a number the member typed', () => {
    expect(readTargetSongCount('12', 15)).toBe(12);
  });

  it('keeps what was there when the field is emptied', () => {
    expect(readTargetSongCount('', 15)).toBe(15);
    expect(readTargetSongCount('nope', 15)).toBe(15);
  });

  it('clamps to the range the API accepts', () => {
    expect(readTargetSongCount('0', 15)).toBe(1);
    expect(readTargetSongCount('99', 15)).toBe(60);
  });
});
