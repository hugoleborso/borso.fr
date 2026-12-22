import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import {
  changeSeat,
  makeLobby,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
} from './game-fixture.test-utils';
import { countPublicVictoryPoints, countVictoryPoints, settleVictory } from './victory.core';

function withNinePublicPoints(state: GameState): GameState {
  const built = [12, 18, 30].reduce(
    (placed, vertex) => withBuilding(placed, 0, vertex, 'city'),
    state,
  );
  return { ...withBuilding(built, 0, 41), awards: { longestRoad: 0, largestArmy: null } };
}

// @FollowsBlueprint test-pure-unit
describe('victory points', () => {
  it('count one per settlement, two per city and two per award', () => {
    const state = withNinePublicPoints(makeLobby());
    expect(countPublicVictoryPoints(state, 0)).toBe(9);
    expect(
      countPublicVictoryPoints({ ...state, awards: { longestRoad: 1, largestArmy: 0 } }, 0),
    ).toBe(9);
    expect(countPublicVictoryPoints(state, 1)).toBe(0);
  });

  it('add the hidden victory point cards only to the seat total', () => {
    const state = withDevelopmentCards(makeLobby(), 2, { 'victory-point': 2, knight: 1 });
    expect([countPublicVictoryPoints(state, 2), countVictoryPoints(state, 2)]).toEqual([0, 2]);
  });
});

describe('settleVictory', () => {
  it('ends the game when the seat whose turn it is reaches the target, hidden cards included', () => {
    const reached = withDevelopmentCards(withNinePublicPoints(makeMainPhase(0)), 0, {
      'victory-point': 1,
    });
    const crowded = {
      ...reached,
      trades: [
        {
          id: 1,
          from: 0,
          give: { wood: 1 },
          receive: { ore: 1 },
          recipients: [1],
          answers: [],
          expiresAt: null,
        },
      ],
      pending: [{ kind: 'discard' as const, seat: 1, count: 4, cause: 'seven' as const }],
      deadlines: [{ kind: 'turn-timer' as const, seat: 0, at: 'later' }],
    };
    const settled = settleVictory(crowded);
    expect([
      settled.phase,
      settled.winner,
      settled.trades,
      settled.pending,
      settled.deadlines,
    ]).toEqual(['finished', 0, [], [], []]);
  });

  it('waits below the target', () => {
    const state = withNinePublicPoints(makeMainPhase(0));
    expect(settleVictory(state)).toBe(state);
  });

  it('never crowns a seat on another seat turn, which waits for its own', () => {
    const state = withDevelopmentCards(withNinePublicPoints(makeMainPhase(1)), 0, {
      'victory-point': 1,
    });
    expect(settleVictory(state)).toBe(state);
  });

  it('crowns nobody during setup or a build window', () => {
    const state = withDevelopmentCards(withNinePublicPoints(makeLobby()), 0, {
      'victory-point': 1,
    });
    expect(settleVictory(state)).toBe(state);
    const window: GameState = {
      ...state,
      phase: 'build-window',
      turn: { seat: 0, number: 3, hasRolled: true, buildWindow: { seat: 0, remaining: [1] } },
    };
    expect(settleVictory(window)).toBe(window);
    expect(settleVictory({ ...window, phase: 'main' }).winner).toBe(0);
  });

  it('reads the target from the settings', () => {
    const state = changeSeat(makeMainPhase(0, { pointTarget: 1 }), 0, {});
    expect(settleVictory(withBuilding(state, 0, 30)).winner).toBe(0);
  });
});
