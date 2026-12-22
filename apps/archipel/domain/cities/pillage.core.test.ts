import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { act, refusalOf, withBuilding } from '../rules/game-fixture.test-utils';
import { makeCitiesRollPhase, withCities } from './cities-fixture.test-utils';

const WOOD_TEN_CORNER = 1;

function makeFallen(): GameState {
  const built = withBuilding(
    withBuilding(withBuilding(makeCitiesRollPhase(0), 0, WOOD_TEN_CORNER, 'city'), 0, 7, 'city'),
    1,
    30,
    'city',
  );
  const landing = withCities(built, { barbarianPosition: 6, cityWalls: [7, 30] });
  return act(landing, 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' });
}

// @FollowsBlueprint test-pure-unit
describe('prepareChoosePillagedCity', () => {
  it('reduces the chosen city to a settlement, drops its wall and gives the piece back', () => {
    const reduced = act(makeFallen(), 0, { type: 'choose-pillaged-city', vertex: 7 });
    expect(reduced.buildings.find((building) => building.vertex === 7)?.kind).toBe('settlement');
    expect(reduced.cities?.cityWalls).toEqual([30]);
    expect([reduced.seats[0]?.supply.cities, reduced.seats[0]?.supply.settlements]).toEqual([5, 4]);
    expect([reduced.phase, reduced.pending]).toEqual([
      'awaiting-decisions',
      [{ kind: 'choose-pillaged-city', seat: 1, cities: [30] }],
    ]);
  });

  it('produces once the last seat chose, from the board as the attack left it', () => {
    const first = act(makeFallen(), 0, { type: 'choose-pillaged-city', vertex: WOOD_TEN_CORNER });
    const last = act(first, 1, { type: 'choose-pillaged-city', vertex: 30 });
    expect([last.phase, last.pending]).toEqual(['main', []]);
    expect(last.seats[0]?.hand).toEqual({ wood: 2, paper: 1 });
  });

  it('refuses a city not offered, a seat with no choice to make and a choice outside the decisions', () => {
    const fallen = makeFallen();
    expect(refusalOf(fallen, 0, { type: 'choose-pillaged-city', vertex: 30 })).toBe(
      'invalid-choice',
    );
    expect(refusalOf(fallen, 2, { type: 'choose-pillaged-city', vertex: 30 })).toBe(
      'nothing-to-decide',
    );
    expect(
      refusalOf({ ...fallen, phase: 'main' }, 0, { type: 'choose-pillaged-city', vertex: 7 }),
    ).toBe('wrong-phase');
  });
});
