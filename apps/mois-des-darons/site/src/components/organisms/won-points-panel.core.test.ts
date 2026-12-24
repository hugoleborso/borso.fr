import { describe, expect, it } from 'vitest';
import { findOwnTotal, findOwnWin } from './won-points-panel.core';

// @FollowsBlueprint test-pure-unit
describe('findOwnTotal', () => {
  const ranking = [
    { memberId: 'm1', points: 212 },
    { memberId: 'm2', points: 131 },
  ];

  it('reads the points of the member', () => {
    expect(findOwnTotal(ranking, 'm2')).toBe(131);
  });

  it('gives nothing before the ranking is read, or for a member not ranked', () => {
    expect(findOwnTotal(undefined, 'm2')).toBeNull();
    expect(findOwnTotal(ranking, 'm3')).toBeNull();
  });
});

describe('findOwnWin', () => {
  const won = { id: 's1', declaredBy: { memberId: 'm1' }, isRefused: false };

  it('celebrates the success the address names', () => {
    expect(findOwnWin([{ ...won, id: 's0' }, won], 's1', 'm1')).toBe(won);
  });

  it('celebrates neither the success of somebody else nor a refused one', () => {
    expect(findOwnWin([won], 's1', 'm2')).toBeNull();
    expect(findOwnWin([{ ...won, isRefused: true }], 's1', 'm1')).toBeNull();
    expect(findOwnWin([won], null, 'm1')).toBeNull();
  });
});
