import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { changeSeat, withBuilding } from '../rules/game-fixture.test-utils';
import { STARTING_SUPPLY } from '../rules/initial-state.core';
import { advanceBarbarians, countBarbarianStrength, listPillageableCities } from './barbarian.core';
import {
  makeCitiesMain,
  makeDefender,
  withCities,
  withDefenders,
} from './cities-fixture.test-utils';

function makeLanding(): GameState {
  const built = withBuilding(
    withBuilding(
      withBuilding(withBuilding(makeCitiesMain(), 0, 1, 'city'), 1, 30, 'city'),
      2,
      40,
      'city',
    ),
    3,
    44,
  );
  return withCities(built, { barbarianPosition: 6, barbarianAttacks: 1 });
}

// @FollowsBlueprint test-pure-unit
describe('advanceBarbarians', () => {
  it('moves the barbarians one step while they are short of the island', () => {
    const sailing = withCities(makeLanding(), { barbarianPosition: 5 });
    const moved = advanceBarbarians(sailing);
    expect([moved.cities?.barbarianPosition, moved.cities?.barbarianAttacks]).toEqual([6, 1]);
    expect(moved.pending).toEqual([]);
  });

  it('gives the defender point to the one seat that defended most when the island holds', () => {
    const defended = withDefenders(makeLanding(), [
      makeDefender(0, 2, { isActive: true, level: 'strong' }),
      makeDefender(1, 31, { isActive: true }),
      makeDefender(3, 45),
    ]);
    const held = advanceBarbarians(defended);
    expect(held.cities?.seats.map((seat) => seat.defenderOfTheRealmPoints)).toEqual([1, 0, 0, 0]);
    expect([held.cities?.barbarianPosition, held.cities?.barbarianAttacks]).toEqual([0, 2]);
    expect(held.cities?.defenders.map((defender) => defender.isActive)).toEqual([
      false,
      false,
      false,
    ]);
    expect(held.pending).toEqual([]);
  });

  it('gives each seat tied for the strongest defense a progress card of its chosen deck instead of a point', () => {
    const tied = withDefenders(makeLanding(), [
      makeDefender(0, 2, { isActive: true, level: 'strong' }),
      makeDefender(1, 31, { isActive: true, level: 'strong' }),
    ]);
    const held = advanceBarbarians(tied);
    expect(held.cities?.seats.map((seat) => seat.defenderOfTheRealmPoints)).toEqual([0, 0, 0, 0]);
    expect(held.pending).toEqual([
      { kind: 'choose-progress-reward', seat: 0 },
      { kind: 'choose-progress-reward', seat: 1 },
    ]);
    const lastCard = withCities(tied, {
      progressDecks: { science: {}, trade: { 'cheap-trades': 1 }, politics: {} },
    });
    expect(advanceBarbarians(lastCard).pending).toEqual([
      { kind: 'choose-progress-reward', seat: 0 },
    ]);
  });

  it('rewards no one when the seats that tie find every progress deck empty', () => {
    const tied = withDefenders(makeLanding(), [
      makeDefender(0, 2, { isActive: true, level: 'strong' }),
      makeDefender(1, 31, { isActive: true, level: 'strong' }),
    ]);
    const empty = withCities(tied, { progressDecks: { science: {}, trade: {}, politics: {} } });
    expect(advanceBarbarians(empty).pending).toEqual([]);
  });

  it('rewards no one when every seat ties with no defense on an island with no city', () => {
    const empty = withCities(makeCitiesMain(), { barbarianPosition: 6 });
    expect(advanceBarbarians(empty).pending).toEqual([]);
  });

  it('makes the weakest seats with a city choose one to lose when the island falls', () => {
    const weak = withDefenders(makeLanding(), [makeDefender(1, 31, { isActive: true })]);
    const fallen = advanceBarbarians(weak);
    expect(fallen.pending).toEqual([
      { kind: 'choose-pillaged-city', seat: 0, cities: [1] },
      { kind: 'choose-pillaged-city', seat: 2, cities: [40] },
    ]);
    expect(fallen.cities?.barbarianPosition).toBe(0);
  });

  it('spares a metropolis and a seat with no settlement piece to put back', () => {
    const spared = changeSeat(
      withCities(makeLanding(), {
        barbarianPosition: 6,
        metropolises: [{ track: 'trade', vertex: 1, seat: 0 }],
      }),
      1,
      { supply: { ...STARTING_SUPPLY, settlements: 0 } },
    );
    expect(advanceBarbarians(spared).pending).toEqual([
      { kind: 'choose-pillaged-city', seat: 2, cities: [40] },
    ]);
    const nobody = withCities(spared, {
      metropolises: [
        { track: 'trade', vertex: 1, seat: 0 },
        { track: 'science', vertex: 40, seat: 2 },
      ],
    });
    expect(advanceBarbarians(nobody).pending).toEqual([]);
  });
});

describe('countBarbarianStrength', () => {
  it('counts every city on the island, a metropolis included', () => {
    expect(countBarbarianStrength(makeLanding())).toBe(3);
  });
});

describe('listPillageableCities', () => {
  it('lists the seat cities that hold no metropolis', () => {
    const landing = withBuilding(makeLanding(), 0, 7, 'city');
    const held = withCities(landing, { metropolises: [{ track: 'trade', vertex: 1, seat: 0 }] });
    expect(listPillageableCities(held, 0)).toEqual([7]);
    expect(listPillageableCities(held, 3)).toEqual([]);
  });
});
