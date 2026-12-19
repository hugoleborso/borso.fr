import { describe, expect, it } from 'vitest';
import { formatRank } from './leaderboard-chip.utils';

// @FollowsBlueprint test-pure-unit
describe('formatRank', () => {
  it('prints a numeric rank as a number', () => {
    expect(formatRank(3, '=')).toBe('3');
  });

  it('prints the supplied label for a tied rank', () => {
    expect(formatRank('ex-aequo', '=')).toBe('=');
  });
});
