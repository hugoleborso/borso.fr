import { describe, expect, it } from 'vitest';
import type { Action } from '../action.types';
import type { GameState } from '../game-state.types';
import {
  act,
  listPathEdges,
  makeMainPhase,
  withBuilding,
  withHand,
  withRoads,
} from '../rules/game-fixture.test-utils';
import { listLegalActions } from '../rules/legal-actions.core';
import { listCitiesCandidates } from './cities-candidates.core';
import {
  makeCitiesMain,
  makeCitiesRollPhase,
  makeDefender,
  withCities,
  withCitiesSeat,
  withDefenders,
} from './cities-fixture.test-utils';

function makeBusyTurn(): GameState {
  const main = makeCitiesMain(0);
  const roads = withRoads(main, 0, listPathEdges(main, [0, 1, 2, 14, 15, 16]));
  const built = withBuilding(withBuilding(roads, 0, 0, 'city'), 1, 30);
  const rich = withHand(built, 0, { brick: 2, wool: 3, ore: 3, wheat: 2, paper: 1, coin: 2 });
  const holding = withCitiesSeat(rich, 0, {
    progressCards: {
      'double-wheat': 1,
      'double-ore': 1,
      'free-roads': 1,
      'free-city-wall': 1,
      'resource-levy': 1,
      'commodity-levy': 1,
      'activate-all-defenders': 1,
      'blocker-sweep': 1,
    },
  });
  return withDefenders(holding, [
    makeDefender(0, 15, { isActive: true, level: 'strong' }),
    makeDefender(0, 2),
    makeDefender(1, 14),
  ]);
}

function listTypes(actions: readonly Action[]): string[] {
  return [...new Set(actions.map((action) => action.type))].toSorted();
}

// @FollowsBlueprint test-pure-unit
describe('listCitiesCandidates', () => {
  it('proposes nothing in a game that leaves the expansion off', () => {
    expect(listCitiesCandidates(makeMainPhase())).toEqual([]);
  });

  it('lets the rules offer every cities action a seat may take on its turn', () => {
    const legal = listLegalActions(makeBusyTurn(), 0);
    expect(listTypes(legal)).toEqual(
      expect.arrayContaining([
        'activate-defender',
        'build-city-wall',
        'build-defender',
        'chase-blocker',
        'displace-defender',
        'improve-city',
        'move-defender',
        'play-progress-card',
        'promote-defender',
      ]),
    );
    const plays = legal.flatMap((action) =>
      action.type === 'play-progress-card' ? [action.card.kind] : [],
    );
    expect([...new Set(plays)].toSorted()).toEqual([
      'activate-all-defenders',
      'blocker-sweep',
      'commodity-levy',
      'double-ore',
      'double-wheat',
      'free-city-wall',
      'free-roads',
      'resource-levy',
    ]);
    expect(legal).toEqual(
      expect.arrayContaining([
        { type: 'improve-city', track: 'politics' },
        { type: 'build-city-wall', vertex: 0 },
        { type: 'build-defender', vertex: 16 },
        { type: 'activate-defender', vertex: 2 },
        { type: 'promote-defender', vertex: 2 },
        { type: 'chase-blocker', defender: 15 },
        { type: 'move-defender', from: 15, to: 16 },
        { type: 'displace-defender', from: 15, to: 14 },
        { type: 'play-progress-card', card: { kind: 'free-city-wall', vertex: 0 } },
        { type: 'play-progress-card', card: { kind: 'resource-levy', resource: 'brick' } },
        { type: 'play-progress-card', card: { kind: 'commodity-levy', commodity: 'cloth' } },
        { type: 'play-progress-card', card: { kind: 'blocker-sweep', tile: 23 } },
      ]),
    );
  });

  it('lets the rules offer each pending cities decision to the seat that holds it', () => {
    const relocating = act(makeBusyTurn(), 0, { type: 'displace-defender', from: 15, to: 14 });
    expect(listLegalActions(relocating, 1)).toEqual([{ type: 'relocate-defender', to: null }]);
    const landing = withCities(withBuilding(makeCitiesRollPhase(0), 1, 30, 'city'), {
      barbarianPosition: 6,
    });
    const fallen = act(landing, 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' });
    expect(listLegalActions(fallen, 1)).toEqual([{ type: 'choose-pillaged-city', vertex: 30 }]);
    const asking = { ...fallen, pending: [{ kind: 'choose-aqueduct-resource' as const, seat: 1 }] };
    expect(listTypes(listLegalActions(asking, 1))).toEqual(['choose-aqueduct-resource']);
    expect(listLegalActions(asking, 1)).toHaveLength(5);
  });
});
