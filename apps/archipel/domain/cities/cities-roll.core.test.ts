import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { act, refusalOf, withBuilding, withHand } from '../rules/game-fixture.test-utils';
import {
  makeCitiesRollPhase,
  makeDefender,
  withCities,
  withDefenders,
  withImprovement,
} from './cities-fixture.test-utils';

const WOOD_TEN_CORNER = 1;

function makeRoller(): GameState {
  const built = withBuilding(
    withBuilding(makeCitiesRollPhase(0), 0, WOOD_TEN_CORNER, 'city'),
    1,
    30,
    'city',
  );
  return withImprovement(built, 1, 'science', 3);
}

// @FollowsBlueprint test-pure-unit
describe('prepareCitiesRoll', () => {
  it('records the event die, moves the barbarians, readies the defenders and produces', () => {
    const roller = withDefenders(makeRoller(), [
      makeDefender(0, 2, { hasActedThisTurn: true, isActive: true }),
    ]);
    const rolled = act(roller, 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' });
    expect(rolled.diceHistory).toEqual([
      { revision: 1, dice: [6, 4], eventDie: 'barbarians', roller: 0 },
    ]);
    expect(rolled.cities?.barbarianPosition).toBe(1);
    expect(rolled.cities?.defenders).toEqual([makeDefender(0, 2, { isActive: true })]);
    expect(rolled.seats[0]?.hand).toEqual({ wood: 1, paper: 1 });
    expect([rolled.phase, rolled.turn?.hasRolled]).toEqual(['awaiting-decisions', true]);
  });

  it('deals the progress cards the server drew on a track face', () => {
    const roller = withImprovement(makeRoller(), 0, 'trade', 1);
    const rolled = act(
      roller,
      0,
      { type: 'roll' },
      { dice: [6, 2], eventDie: 'trade', progressCards: [{ seat: 0, card: 'resource-levy' }] },
    );
    expect(rolled.cities?.seats[0]?.progressCards).toEqual({ 'resource-levy': 1 });
  });

  it('throws on a record that lacks the event die or the progress draws of a track face', () => {
    const roller = makeRoller();
    expect(() => act(roller, 0, { type: 'roll' }, { dice: [6, 4] })).toThrow(
      new IllegalStateError('Record 1 lacks the outcome eventDie'),
    );
    expect(() => act(roller, 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'science' })).toThrow(
      new IllegalStateError('Record 1 lacks the outcome progressCards'),
    );
  });

  it('holds production back until the seats that lost the attack chose their city', () => {
    const landing = withCities(makeRoller(), { barbarianPosition: 6 });
    const fallen = act(landing, 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' });
    expect(fallen.phase).toBe('awaiting-decisions');
    expect(fallen.pending).toEqual([
      { kind: 'choose-pillaged-city', seat: 0, cities: [WOOD_TEN_CORNER] },
      { kind: 'choose-pillaged-city', seat: 1, cities: [30] },
    ]);
    expect(fallen.seats[0]?.hand).toEqual({});
  });

  it('starts the blocker on a 7 and offers no aqueduct', () => {
    const rolled = act(makeRoller(), 0, { type: 'roll' }, { dice: [3, 4], eventDie: 'barbarians' });
    expect(rolled.pending).toEqual([{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }]);
  });

  it('lets a seat at the third science level that got nothing take a resource of its choice', () => {
    const rolled = act(makeRoller(), 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' });
    expect([rolled.phase, rolled.pending]).toEqual([
      'awaiting-decisions',
      [{ kind: 'choose-aqueduct-resource', seat: 1 }],
    ]);
    const chosen = act(rolled, 1, { type: 'choose-aqueduct-resource', resource: 'ore' });
    expect([chosen.phase, chosen.pending, chosen.seats[1]?.hand]).toEqual(['main', [], { ore: 1 }]);
    expect(chosen.bank.ore).toBe(18);
  });

  it('keeps the decisions open until every seat at the third science level chose', () => {
    const both = withImprovement(makeRoller(), 2, 'science', 4);
    const rolled = act(both, 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' });
    const first = act(rolled, 2, { type: 'choose-aqueduct-resource', resource: 'wool' });
    expect([first.phase, first.pending]).toEqual([
      'awaiting-decisions',
      [{ kind: 'choose-aqueduct-resource', seat: 1 }],
    ]);
  });

  it('offers no aqueduct to a seat that got cards, nor when the bank has no resource left', () => {
    const fed = withImprovement(makeRoller(), 0, 'science', 3);
    const rolled = act(fed, 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' });
    expect(rolled.pending).toEqual([{ kind: 'choose-aqueduct-resource', seat: 1 }]);
    const oreOnly = { ...makeRoller(), bank: { ore: 3, paper: 3 } };
    const ore = act(oreOnly, 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' });
    expect(ore.pending).toEqual([{ kind: 'choose-aqueduct-resource', seat: 1 }]);
    const emptyBank = { ...makeRoller(), bank: { paper: 3 } };
    const dry = act(emptyBank, 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' });
    expect([dry.phase, dry.pending]).toEqual(['main', []]);
  });

  it('refuses an aqueduct choice outside the decisions, by another seat or from an empty pile', () => {
    const rolled = act(makeRoller(), 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' });
    expect(refusalOf(makeRoller(), 1, { type: 'choose-aqueduct-resource', resource: 'ore' })).toBe(
      'wrong-phase',
    );
    expect(refusalOf(rolled, 0, { type: 'choose-aqueduct-resource', resource: 'ore' })).toBe(
      'nothing-to-decide',
    );
    const noOre = { ...rolled, bank: { ...rolled.bank, ore: 0 } };
    expect(refusalOf(noOre, 1, { type: 'choose-aqueduct-resource', resource: 'ore' })).toBe(
      'bank-empty',
    );
  });

  it('refuses a roll outside the roller own roll phase', () => {
    expect(refusalOf(makeRoller(), 1, { type: 'roll' })).toBe('not-your-turn');
    const main = withHand({ ...makeRoller(), phase: 'main' }, 0, {});
    expect(refusalOf(main, 0, { type: 'roll' })).toBe('wrong-phase');
  });
});
