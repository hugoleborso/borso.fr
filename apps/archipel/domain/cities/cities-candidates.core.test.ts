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
import { listCitiesCandidates, listHandPicks } from './cities-candidates.core';
import { readNumberToken } from '../board/coast.core';
import {
  makeCitiesMain,
  makeCitiesRollPhase,
  makeDefender,
  withCities,
  withCitiesSeat,
  withDefenders,
} from './cities-fixture.test-utils';
import { IMPROVEMENT_TRACKS, PROGRESS_CARDS } from './cities.types';

function makeBusyTurn(): GameState {
  const main = makeCitiesMain(0);
  const roads = withRoads(main, 0, listPathEdges(main, [0, 1, 2, 14, 15, 16]));
  const built = withBuilding(withBuilding(roads, 0, 0, 'city'), 1, 30);
  const rich = withHand(
    withHand(built, 0, { brick: 2, wool: 3, ore: 3, wheat: 2, paper: 1, coin: 2 }),
    1,
    { brick: 1, cloth: 1 },
  );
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

  it('offers every progress card that would change something, and the chosen dice before the roll', () => {
    const main = makeCitiesMain(0);
    const roads = withRoads(
      withRoads(main, 0, listPathEdges(main, [1, 2, 14])),
      1,
      listPathEdges(main, [30, 29]),
    );
    const built = withBuilding(
      withBuilding(withBuilding(withBuilding(roads, 0, 1), 0, 0, 'city'), 1, 30, 'city'),
      1,
      38,
      'city',
    );
    const dealt = withHand(withHand(built, 0, { wheat: 1, ore: 2, paper: 3 }), 1, {
      ore: 3,
      coin: 1,
    });
    const everyKind = Object.fromEntries(
      IMPROVEMENT_TRACKS.flatMap((track) => PROGRESS_CARDS[track]).map((kind) => [kind, 1]),
    );
    const holding = withCitiesSeat(withCitiesSeat(dealt, 0, { progressCards: everyKind }), 1, {
      progressCards: { spy: 1 },
    });
    const table = withDefenders(holding, [makeDefender(0, 2), makeDefender(1, 14)]);
    const plays = listLegalActions(table, 0).flatMap((action) =>
      action.type === 'play-progress-card' ? [action.card.kind] : [],
    );
    const playable = IMPROVEMENT_TRACKS.flatMap((track) => PROGRESS_CARDS[track]).filter(
      (kind) => !kind.endsWith('victory-point') && kind !== 'choose-dice',
    );
    expect([...new Set(plays)].toSorted()).toEqual(playable.toSorted());
    const rolling = {
      ...table,
      phase: 'roll' as const,
      turn: { seat: 0, number: 2, hasRolled: false, buildWindow: null },
    };
    expect(
      listLegalActions(rolling, 0).filter(
        (action) => action.type === 'play-progress-card' && action.card.kind === 'choose-dice',
      ),
    ).toHaveLength(36);
  });

  it('offers every way to answer a progress card decision, and no other', () => {
    const table = withHand(withHand(makeCitiesMain(0), 1, { wood: 1, ore: 2, coin: 1 }), 0, {
      wheat: 1,
    });
    const answers = (pending: GameState['pending'], seat: number) =>
      listLegalActions({ ...table, phase: 'awaiting-decisions', pending }, seat);
    expect(answers([{ kind: 'give-cards', seat: 1, to: 0, count: 2 }], 1)).toEqual([
      { type: 'give-cards', cards: { wood: 1, ore: 1 } },
      { type: 'give-cards', cards: { wood: 1, coin: 1 } },
      { type: 'give-cards', cards: { ore: 2 } },
      { type: 'give-cards', cards: { ore: 1, coin: 1 } },
    ]);
    expect(answers([{ kind: 'take-cards', seat: 0, from: 1, count: 1 }], 0)).toEqual([
      { type: 'take-cards', cards: { wood: 1 } },
      { type: 'take-cards', cards: { ore: 1 } },
      { type: 'take-cards', cards: { coin: 1 } },
    ]);
    expect(answers([{ kind: 'give-commodity', seat: 1, to: 0 }], 1)).toEqual([
      { type: 'give-commodity', commodity: 'coin' },
    ]);
    const spied = withCitiesSeat(table, 1, { progressCards: { spy: 1, sabotage: 2 } });
    expect(
      listLegalActions(
        {
          ...spied,
          phase: 'awaiting-decisions',
          pending: [{ kind: 'take-progress-card', seat: 0, from: 1 }],
        },
        0,
      ),
    ).toEqual([
      { type: 'take-progress-card', card: 'sabotage' },
      { type: 'take-progress-card', card: 'spy' },
    ]);
    expect(answers([{ kind: 'choose-progress-reward', seat: 0 }], 0)).toEqual([
      { type: 'choose-progress-reward', track: 'science' },
      { type: 'choose-progress-reward', track: 'trade' },
      { type: 'choose-progress-reward', track: 'politics' },
    ]);
  });

  it('lists the token tiles as swaps, both orders of two defenders as promotions, and gifts from the giver only', () => {
    const guarded = withDefenders(makeCitiesMain(0), [makeDefender(0, 1), makeDefender(0, 2)]);
    const plays = listCitiesCandidates(guarded).flatMap((action) =>
      action.type === 'play-progress-card' ? [action.card] : [],
    );
    const swapped = plays.flatMap((card) => (card.kind === 'swap-number-tokens' ? card.tiles : []));
    const tokenTiles = guarded.board.tiles.filter((tile) => readNumberToken(tile.face) !== null);
    expect(swapped).toHaveLength(2 * tokenTiles.length ** 2);
    expect(swapped.every((tile) => tokenTiles.some((token) => token.id === tile))).toBe(true);
    expect(plays).toContainEqual({ kind: 'free-promotions', defenders: [1, 2] });
    expect(plays).toContainEqual({ kind: 'free-promotions', defenders: [2, 1] });
    const taking: GameState = {
      ...withHand(withHand(guarded, 1, { ore: 1 }), 0, { wood: 1 }),
      phase: 'awaiting-decisions',
      pending: [{ kind: 'take-cards', seat: 0, from: 1, count: 1 }],
    };
    expect(listCitiesCandidates(taking).filter((action) => action.type === 'give-cards')).toEqual(
      [],
    );
  });

  it('picks each count of cards a hand can give, once per combination', () => {
    expect(listHandPicks({ wood: 1, ore: 2 }, 2)).toEqual([{ wood: 1, ore: 1 }, { ore: 2 }]);
    expect(listHandPicks({ wood: 1, ore: 2 }, 3)).toEqual([{ wood: 1, ore: 2 }]);
    expect(listHandPicks({ wood: 1 }, 2)).toEqual([]);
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
