import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { makeMainPhase, withBuilding } from '../rules/game-fixture.test-utils';
import {
  countActiveStrength,
  dropCitiesDecision,
  listCitiesOf,
  listRivalDefenderVertices,
  refuseCitiesDecision,
  requireCities,
  requireCitiesDecision,
  requireDefender,
  updateDefender,
} from './cities-access.core';
import { makeCitiesMain, makeDefender, withDefenders } from './cities-fixture.test-utils';

function makeDeciding(): GameState {
  return {
    ...makeCitiesMain(),
    phase: 'awaiting-decisions',
    pending: [
      { kind: 'choose-aqueduct-resource', seat: 0 },
      { kind: 'choose-aqueduct-resource', seat: 1 },
      { kind: 'choose-pillaged-city', seat: 0, cities: [1] },
    ],
  };
}

// @FollowsBlueprint test-pure-unit
describe('requireCities', () => {
  it('throws on a game that leaves the expansion off', () => {
    expect(() => requireCities(makeMainPhase())).toThrow(
      new IllegalStateError('The city expansion is off in this game'),
    );
  });
});

describe('requireDefender', () => {
  it('throws where no defender stands', () => {
    const guarded = withDefenders(makeCitiesMain(), [makeDefender(1, 4)]);
    expect(requireDefender(guarded, 4).seat).toBe(1);
    expect(() => requireDefender(guarded, 5)).toThrow(
      new IllegalStateError('No defender stands on vertex 5'),
    );
  });
});

describe('listRivalDefenderVertices', () => {
  it('lists the vertices of the other seats defenders, and none without the expansion', () => {
    const guarded = withDefenders(makeCitiesMain(), [makeDefender(0, 4), makeDefender(1, 5)]);
    expect(listRivalDefenderVertices(guarded, 0)).toEqual([5]);
    expect(listRivalDefenderVertices(makeMainPhase(), 0)).toEqual([]);
  });
});

describe('updateDefender', () => {
  it('changes the defender on that vertex and no other', () => {
    const guarded = withDefenders(makeCitiesMain(), [makeDefender(1, 4), makeDefender(1, 5)]);
    const updated = updateDefender(guarded, 4, () => ({ isActive: true }));
    expect(updated.cities?.defenders.map((defender) => defender.isActive)).toEqual([true, false]);
  });
});

describe('countActiveStrength', () => {
  it('adds one, two or three per active defender of the seat, by level', () => {
    const guarded = withDefenders(makeCitiesMain(), [
      makeDefender(0, 1, { isActive: true }),
      makeDefender(0, 2, { isActive: true, level: 'strong' }),
      makeDefender(0, 3, { isActive: true, level: 'mighty' }),
      makeDefender(0, 4, { level: 'mighty' }),
      makeDefender(1, 5, { isActive: true }),
    ]);
    expect([countActiveStrength(guarded, 0), countActiveStrength(guarded, 1)]).toEqual([6, 1]);
  });
});

describe('listCitiesOf', () => {
  it('lists the seat own cities and no settlement', () => {
    const built = withBuilding(
      withBuilding(withBuilding(makeCitiesMain(), 0, 1, 'city'), 0, 7),
      1,
      30,
      'city',
    );
    expect(listCitiesOf(built, 0)).toEqual([1]);
  });
});

describe('refuseCitiesDecision', () => {
  it('refuses outside the decisions and a seat with nothing of that kind to decide', () => {
    expect(refuseCitiesDecision(makeCitiesMain(), 0, 'choose-pillaged-city')).toBe('wrong-phase');
    expect(refuseCitiesDecision(makeDeciding(), 1, 'choose-pillaged-city')).toBe(
      'nothing-to-decide',
    );
    expect(refuseCitiesDecision(makeDeciding(), 0, 'choose-pillaged-city')).toBeNull();
  });
});

describe('requireCitiesDecision', () => {
  it('throws for a seat with nothing of that kind to decide', () => {
    expect(requireCitiesDecision(makeDeciding(), 0, 'choose-pillaged-city').cities).toEqual([1]);
    expect(() => requireCitiesDecision(makeDeciding(), 1, 'relocate-defender')).toThrow(
      new IllegalStateError('Seat 1 has no relocate-defender to decide'),
    );
  });
});

describe('dropCitiesDecision', () => {
  it('drops that seat decision of that kind and keeps every other', () => {
    expect(dropCitiesDecision(makeDeciding(), 0, 'choose-aqueduct-resource').pending).toEqual([
      { kind: 'choose-aqueduct-resource', seat: 1 },
      { kind: 'choose-pillaged-city', seat: 0, cities: [1] },
    ]);
  });
});
