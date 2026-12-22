import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { reduceRecord } from '../reduce.core';
import { EVERY_DICE_PAIR } from './dice.core';
import {
  act,
  makeMainPhase,
  makeRecord,
  refusalOf,
  withBuilding,
  withHand,
} from './game-fixture.test-utils';

function waitingForRoll(seat = 0, dice: 'random' | 'balanced' = 'random'): GameState {
  const main = makeMainPhase(seat, { dice });
  return { ...main, phase: 'roll', turn: { seat, number: 1, hasRolled: false, buildWindow: null } };
}

// @FollowsBlueprint test-pure-unit
describe('roll', () => {
  it('records the dice and produces for every seat', () => {
    const rolled = act(withBuilding(waitingForRoll(), 2, 0), 0, { type: 'roll' }, { dice: [5, 3] });
    expect([
      rolled.phase,
      rolled.turn?.hasRolled,
      rolled.seats[2]?.hand,
      rolled.diceHistory,
    ]).toEqual([
      'main',
      true,
      { brick: 1 },
      [{ revision: 1, dice: [5, 3], eventDie: null, roller: 0 }],
    ]);
  });

  it('is refused out of turn and once rolled', () => {
    expect(refusalOf(waitingForRoll(1), 0, { type: 'roll' })).toBe('not-your-turn');
    expect(refusalOf(makeMainPhase(0), 0, { type: 'roll' })).toBe('wrong-phase');
  });

  it('needs the dice the server drew', () => {
    const state = waitingForRoll();
    expect(() =>
      reduceRecord(state, makeRecord(state, { kind: 'seat', seat: 0 }, { type: 'roll' })),
    ).toThrow(IllegalStateError);
  });

  it('draws from the balanced deck when the table plays with it', () => {
    const rolled = act(waitingForRoll(0, 'balanced'), 0, { type: 'roll' }, { dice: [1, 1] });
    expect(rolled.decks.balancedDice).toEqual(EVERY_DICE_PAIR.slice(1));
    expect(
      act(waitingForRoll(), 0, { type: 'roll' }, { dice: [1, 1] }).decks.balancedDice,
    ).toBeNull();
  });

  it('on a seven produces nothing and asks the roller to move the blocker', () => {
    const rolled = act(withBuilding(waitingForRoll(), 2, 0), 0, { type: 'roll' }, { dice: [3, 4] });
    expect([rolled.phase, rolled.pending, rolled.seats[2]?.hand]).toEqual([
      'awaiting-decisions',
      [{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }],
      {},
    ]);
  });

  it('on a seven asks every seat over seven cards to discard half first', () => {
    const crowded = withHand(withHand(waitingForRoll(), 1, { wood: 8, ore: 1 }), 2, { wood: 7 });
    const rolled = act(crowded, 0, { type: 'roll' }, { dice: [6, 1] });
    expect(rolled.pending).toEqual([{ kind: 'discard', seat: 1, count: 4, cause: 'seven' }]);
  });
});
