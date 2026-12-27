import { describe, expect, it } from 'vitest';
import { isTableStillAt } from './table-place.core';

// @FollowsBlueprint test-pure-unit
describe('isTableStillAt', () => {
  const place = { currentRound: 9, phase: 'scoring' } as const;

  it('recognises the round and the phase a move left from', () => {
    expect(isTableStillAt(place, place)).toBe(true);
  });

  it.each([
    ['another round', { currentRound: 10, phase: 'scoring' }],
    ['another phase', { currentRound: 9, phase: 'bidding' }],
  ] as const)('sees a table moved to %s', (_change, game) => {
    expect(isTableStillAt(place, game)).toBe(false);
  });

  it('sees no place when nothing was moved', () => {
    expect(isTableStillAt(undefined, place)).toBe(false);
  });
});
