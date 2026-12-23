import { describe, expect, it } from 'vitest';
import { withBuilding, withDevelopmentCards } from '../rules/game-fixture.test-utils';
import { makeRushGame } from './rush-fixture.test-utils';
import { settleRushVictory } from './rush-victory.core';

// @FollowsBlueprint test-pure-unit
describe('settleRushVictory', () => {
  it('crowns nobody below the target and changes nothing', () => {
    const live = withBuilding(makeRushGame({ pointTarget: 2 }), 1, 0);
    expect(settleRushVictory(live, 1)).toBe(live);
  });

  it('crowns any seat at the target, hidden cards included, outside any turn', () => {
    const live = withDevelopmentCards(withBuilding(makeRushGame({ pointTarget: 2 }), 2, 0), 2, {
      'victory-point': 1,
    });
    const crowned = settleRushVictory(live, 0);
    expect([crowned.phase, crowned.winner, crowned.deadlines, crowned.trades]).toEqual([
      'finished',
      2,
      [],
      [],
    ]);
  });

  it('crowns the acting seat first, then the others clockwise from it', () => {
    const both = withBuilding(withBuilding(makeRushGame({ pointTarget: 1 }), 0, 0), 2, 10);
    expect([
      settleRushVictory(both, 2).winner,
      settleRushVictory(both, 0).winner,
      settleRushVictory(both, 1).winner,
      settleRushVictory(both, 3).winner,
    ]).toEqual([2, 0, 2, 0]);
  });
});
