import { describe, expect, it } from 'vitest';
import type { Action } from '@domain/action.types';
import type { ProgressCardPlay } from '@domain/cities/cities.types';
import {
  makeCitiesMain,
  makeDefender,
  withCities,
  withDefenders,
  withImprovement,
} from '@domain/cities/cities-fixture.test-utils';
import type { GameState } from '@domain/game-state.types';
import {
  listPathEdges,
  makeMainPhase,
  withBuilding,
  withHand,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import { POINTS_PER_AWARD } from '@domain/rules/victory.core';
import {
  MAIN_ISLAND,
  isOnIsland,
  listTilesOf,
  makeSeaMain,
} from '@domain/sea/sea-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import {
  CITY_WALL_VALUE,
  DEFENDER_VALUE,
  IMPROVEMENT_VALUE,
  PROGRESS_CARD_PLAY_VALUE,
  ROAD_BUILDING_BONUS,
  projectAction,
  readPosition,
} from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';
import type { SeatView } from '@domain/views/seat-view.types';
import {
  BLOCKER_SWEEP_SHARE,
  CHEAP_TRADE_VALUE,
  chooseDiceBeforeRoll,
  IDLE_DEFENDER_COST,
  IMPROVEMENT_LEVEL_VALUE,
  LEADER_VICTIM_VALUE,
  MERCHANT_SHARE_VALUE,
  METROPOLIS_POINTS_VALUE,
  OWN_ROAD_COST,
  isBarbarianThreat,
  projectSolidAction,
} from './expansion-value.core';
import { LEADER_SHARE, scoreBlockerTile } from './bot-decision.core';

const WEIGHTS = STYLE_WEIGHTS.builder;
const OWN_CITY = 30;
const OTHER_CORNER = 43;
const NINE_TILE = 17;
const SIX_TILE = 23;

function citiesWithOwnCity(): GameState {
  return withBuilding(makeCitiesMain(0), 0, OWN_CITY, 'city');
}

function bonusOf(state: GameState, action: Action): number {
  const view = viewOf(state, 0);
  return projectSolidAction(view, readPosition(view), action, WEIGHTS).bonus;
}

function progress(card: ProgressCardPlay): Action {
  return { type: 'play-progress-card', card };
}

function placeMerchant(state: GameState, tile: number): { points: number; bonus: number } {
  const view = viewOf(state, 0);
  const before = readPosition(view);
  const placed = progress({ kind: 'place-merchant', tile });
  const after = projectSolidAction(view, before, placed, WEIGHTS);
  return { points: after.victoryPoints - before.victoryPoints, bonus: after.bonus };
}

function scoreCheapTradesWith(ore: number): number {
  const cheap = progress({ kind: 'cheap-trades', card: 'ore' });
  return bonusOf(withHand(citiesWithOwnCity(), 0, { ore }), cheap);
}

// @FollowsBlueprint test-pure-unit
describe('isBarbarianThreat', () => {
  it('warns when the barbarians are two steps away and the active defense is short', () => {
    const near = withCities(citiesWithOwnCity(), { barbarianPosition: 5 });
    expect(isBarbarianThreat(viewOf(near, 0))).toBe(true);
    expect(isBarbarianThreat(viewOf(withCities(near, { barbarianPosition: 4 }), 0))).toBe(false);
    const defended = withDefenders(near, [makeDefender(1, 0, { isActive: true })]);
    expect(isBarbarianThreat(viewOf(defended, 0))).toBe(false);
    const idle = withDefenders(near, [makeDefender(1, 0)]);
    expect(isBarbarianThreat(viewOf(idle, 0))).toBe(true);
    const theirs = withCities(withBuilding(makeCitiesMain(0), 1, OWN_CITY, 'city'), {
      barbarianPosition: 6,
    });
    expect(isBarbarianThreat(viewOf(theirs, 0))).toBe(false);
    expect(isBarbarianThreat(viewOf(makeMainPhase(0), 0))).toBe(false);
  });

  it('counts only its own cities as a target and only the cities of the table as strength', () => {
    const settled = withCities(
      withBuilding(withBuilding(makeCitiesMain(0), 0, OWN_CITY), 1, OTHER_CORNER, 'city'),
      { barbarianPosition: 6 },
    );
    expect(isBarbarianThreat(viewOf(settled, 0))).toBe(false);
    const near = withCities(citiesWithOwnCity(), { barbarianPosition: 6 });
    const defended = withDefenders(withBuilding(near, 0, OTHER_CORNER), [
      makeDefender(1, 0, { isActive: true }),
    ]);
    expect(isBarbarianThreat(viewOf(defended, 0))).toBe(false);
    const twoCities = withDefenders(withBuilding(near, 0, OTHER_CORNER, 'city'), [
      makeDefender(1, 0, { isActive: true }),
    ]);
    expect(isBarbarianThreat(viewOf(twoCities, 0))).toBe(true);
  });
});

describe('projectSolidAction', () => {
  it('moves a ship from one edge to another', () => {
    const view = viewOf(makeMainPhase(0), 0);
    const position = {
      ...readPosition(view),
      roads: [
        { edge: 3, seat: 0 },
        { edge: 4, seat: 1 },
      ],
    };
    const moved = projectSolidAction(
      view,
      position,
      { type: 'move-ship', from: 3, to: 9 },
      WEIGHTS,
    );
    expect(moved.roads).toEqual([
      { edge: 9, seat: 0 },
      { edge: 4, seat: 1 },
    ]);
  });

  it('values an improvement by its level and by the metropolis it takes', () => {
    const third = withImprovement(withHand(citiesWithOwnCity(), 0, { paper: 4 }), 0, 'science', 3);
    const improve: Action = { type: 'improve-city', track: 'science' };
    expect(bonusOf(third, improve)).toBe(IMPROVEMENT_VALUE + METROPOLIS_POINTS_VALUE + 4);
    const first = withHand(citiesWithOwnCity(), 0, { paper: 1 });
    expect(bonusOf(first, improve)).toBe(IMPROVEMENT_VALUE + IMPROVEMENT_LEVEL_VALUE);
    const held = withCities(withImprovement(third, 1, 'science', 4), {
      metropolises: [{ track: 'science', vertex: 0, seat: 1 }],
    });
    expect(bonusOf(held, improve)).toBe(IMPROVEMENT_VALUE + 4);
    const beaten = withCities(withImprovement(third, 1, 'science', 3), {
      metropolises: [{ track: 'science', vertex: 0, seat: 1 }],
    });
    expect(bonusOf(beaten, improve)).toBe(IMPROVEMENT_VALUE + METROPOLIS_POINTS_VALUE + 4);
    const own = withCities(withImprovement(third, 0, 'science', 4), {
      metropolises: [{ track: 'science', vertex: OWN_CITY, seat: 0 }],
    });
    expect(bonusOf(own, improve)).toBe(IMPROVEMENT_VALUE + 5);
    expect(bonusOf(makeMainPhase(0), improve)).toBe(IMPROVEMENT_VALUE);
    const otherTrack = withCities(third, {
      metropolises: [{ track: 'trade', vertex: OWN_CITY, seat: 0 }],
    });
    expect(bonusOf(otherTrack, improve)).toBe(IMPROVEMENT_VALUE + METROPOLIS_POINTS_VALUE + 4);
  });

  it('builds defenders only against a barbarian threat', () => {
    const calm = withHand(citiesWithOwnCity(), 0, {
      wool: 1,
      ore: 1,
      wheat: 1,
    });
    const near = withCities(calm, { barbarianPosition: 6 });
    for (const action of [
      { type: 'build-defender', vertex: 0 },
      { type: 'activate-defender', vertex: 0 },
      { type: 'promote-defender', vertex: 0 },
    ] as const) {
      expect(bonusOf(near, action)).toBe(2 * DEFENDER_VALUE);
      expect(bonusOf(calm, action)).toBe(DEFENDER_VALUE - IDLE_DEFENDER_COST);
    }
  });

  it('builds a wall for a crowded hand or a barbarian threat', () => {
    const wall: Action = { type: 'build-city-wall', vertex: OWN_CITY };
    const crowded = withHand(citiesWithOwnCity(), 0, { brick: 6 });
    expect(bonusOf(crowded, wall)).toBe(2 * CITY_WALL_VALUE);
    const crowdedGift: Action = progress({
      kind: 'free-city-wall',
      vertex: OWN_CITY,
    });
    expect(bonusOf(crowded, crowdedGift)).toBe(2 * CITY_WALL_VALUE);
    const light = withHand(citiesWithOwnCity(), 0, { brick: 5 });
    expect(bonusOf(light, wall)).toBe(CITY_WALL_VALUE);
    expect(bonusOf(withCities(light, { barbarianPosition: 6 }), wall)).toBe(2 * CITY_WALL_VALUE);
  });

  it('plays each progress card for what it brings', () => {
    const table = withHand(withHand(withBuilding(citiesWithOwnCity(), 1, 43), 1, { ore: 3 }), 2, {
      wool: 2,
    });
    const view = viewOf(table, 0);
    const position = readPosition(view);
    const project = (card: ProgressCardPlay) =>
      projectSolidAction(view, position, progress(card), WEIGHTS);
    expect(project({ kind: 'double-wheat' }).hand).toEqual({ wheat: 2 });
    expect(project({ kind: 'double-ore' }).hand).toEqual({ ore: 2 });
    expect(project({ kind: 'resource-levy', resource: 'ore' }).hand).toEqual({
      ore: 1,
    });
    expect(project({ kind: 'resource-levy', resource: 'brick' }).hand).toEqual({});
    const homeless = withHand(withBuilding(makeCitiesMain(0), 1, OTHER_CORNER), 1, { ore: 3 });
    const rich = viewOf(withHand(withHand(homeless, 2, { wool: 2 }), 0, { ore: 6 }), 0);
    const levy = progress({ kind: 'resource-levy', resource: 'ore' });
    expect(projectSolidAction(rich, readPosition(rich), levy, WEIGHTS).hand).toEqual({ ore: 7 });
    expect(project({ kind: 'commodity-levy', commodity: 'cloth' }).hand).toEqual({ cloth: 1 });
    expect(project({ kind: 'free-roads' }).bonus).toBe(ROAD_BUILDING_BONUS);
    expect(project({ kind: 'free-city-wall', vertex: OWN_CITY }).bonus).toBe(CITY_WALL_VALUE);
    expect(project({ kind: 'activate-all-defenders' }).bonus).toBe(-IDLE_DEFENDER_COST);
    expect(project({ kind: 'blocker-sweep', tile: 25 }).bonus).toBeCloseTo(
      BLOCKER_SWEEP_SHARE * scoreBlockerTile(view, 25, LEADER_SHARE),
    );
    const others: readonly ProgressCardPlay[] = [
      { kind: 'forced-exchange' },
      { kind: 'remove-road', edge: 1 },
      { kind: 'displace-defender', defender: 2 },
      { kind: 'sabotage' },
      { kind: 'collect-gifts' },
    ];
    expect(others.map((card) => project(card).bonus)).toEqual(
      others.map(() => PROGRESS_CARD_PLAY_VALUE),
    );
  });

  it('aims a card at the leader rather than at another seat', () => {
    const view = viewOf(withBuilding(withBuilding(citiesWithOwnCity(), 1, 43), 2, 0, 'city'), 0);
    for (const kind of ['spy', 'take-from-leader', 'desert-defender'] as const) {
      const bonus = (victim: number) =>
        projectSolidAction(view, readPosition(view), progress({ kind, victim }), WEIGHTS).bonus;
      expect([bonus(1), bonus(2)]).toEqual([
        PROGRESS_CARD_PLAY_VALUE,
        PROGRESS_CARD_PLAY_VALUE + LEADER_VICTIM_VALUE,
      ]);
    }
  });

  it('removes the road of a rival, never its own', () => {
    const roads = withRoads(withRoads(citiesWithOwnCity(), 0, [49]), 1, [1]);
    const remove = (edge: number) => bonusOf(roads, progress({ kind: 'remove-road', edge }));
    expect([remove(1), remove(49)]).toEqual([PROGRESS_CARD_PLAY_VALUE, -OWN_ROAD_COST]);
  });

  it('places the merchant for its point, on the tile that harvests it most', () => {
    const table = citiesWithOwnCity();
    expect(placeMerchant(table, NINE_TILE).points).toBe(1);
    expect(placeMerchant(table, NINE_TILE).bonus).toBeCloseTo(MERCHANT_SHARE_VALUE * 2 * 4);
    expect(placeMerchant(table, SIX_TILE).bonus).toBeCloseTo(MERCHANT_SHARE_VALUE * 2 * 5);
    const held = withCities(table, { merchant: { tile: NINE_TILE, seat: 0 } });
    const moved = placeMerchant(held, SIX_TILE);
    expect(moved.points).toBe(0);
    expect(moved.bonus).toBeCloseTo(MERCHANT_SHARE_VALUE * 2);
    expect(
      placeMerchant(withCities(table, { merchant: { tile: SIX_TILE, seat: 0 } }), NINE_TILE).bonus,
    ).toBeLessThan(0);
    const rival = withCities(table, { merchant: { tile: NINE_TILE, seat: 1 } });
    expect(placeMerchant(rival, NINE_TILE).points).toBe(1);
  });

  it('opens cheap trades only on a card it holds four of', () => {
    expect(scoreCheapTradesWith(3)).toBe(0);
    expect(scoreCheapTradesWith(4)).toBeCloseTo(2 * CHEAP_TRADE_VALUE);
    expect(scoreCheapTradesWith(7)).toBeCloseTo(3 * CHEAP_TRADE_VALUE);
  });

  it('counts the two points of the longest road a road or a ship takes', () => {
    const table = makeMainPhase(0);
    const path = listPathEdges(table, [30, 29, 19, 14, 2, 1]);
    const [last = 0, ...rest] = path.toReversed();
    const view = viewOf(withRoads(withBuilding(table, 0, 30), 0, rest), 0);
    const before = readPosition(view);
    for (const type of ['place-road', 'place-ship'] as const) {
      const after = projectSolidAction(view, before, { type, edge: last }, WEIGHTS);
      expect(after.victoryPoints - before.victoryPoints).toBe(POINTS_PER_AWARD);
    }
  });

  it('counts the point a first settlement on another island brings', () => {
    const table = makeSeaMain(0);
    const home = table.board.vertices.find((spot) => isOnIsland(table, spot.id, MAIN_ISLAND));
    const far = listTilesOf(table, 'gold').flatMap((tile) =>
      table.board.vertices.filter(
        (spot) => spot.tiles.includes(tile) && !isOnIsland(table, spot.id, MAIN_ISLAND),
      ),
    )[0];
    const view = viewOf(withBuilding(table, 0, home?.id ?? 0), 0);
    const before = readPosition(view);
    const settle: Action = { type: 'place-settlement', vertex: far?.id ?? 0 };
    const after = projectSolidAction(view, before, settle, WEIGHTS);
    expect(after.victoryPoints - before.victoryPoints).toBe(2);
  });

  it('fixes the dice before the roll only on a total its own buildings harvest twice', () => {
    const view = viewOf(citiesWithOwnCity(), 0);
    const dice = (pair: readonly [1 | 2 | 3 | 4 | 5 | 6, 1 | 2 | 3 | 4 | 5 | 6]): Action =>
      progress({ kind: 'choose-dice', dice: pair });
    const offered: SeatView = {
      ...view,
      legalActions: [{ type: 'roll' }, dice([1, 1]), dice([4, 5]), dice([3, 3])],
    };
    expect(chooseDiceBeforeRoll(offered)).toEqual(dice([4, 5]));
    expect(
      chooseDiceBeforeRoll({ ...view, legalActions: [{ type: 'roll' }, dice([1, 1])] }),
    ).toBeNull();
    expect(chooseDiceBeforeRoll({ ...view, legalActions: [{ type: 'roll' }] })).toBeNull();
    const withOtherCard: SeatView = {
      ...offered,
      legalActions: [progress({ kind: 'double-wheat' }), ...offered.legalActions],
    };
    expect(chooseDiceBeforeRoll(withOtherCard)).toEqual(dice([4, 5]));
  });

  it('counts neither the tile under the blocker nor the buildings of other seats', () => {
    const nine: Action = progress({ kind: 'choose-dice', dice: [4, 5] });
    const blocked = viewOf({ ...citiesWithOwnCity(), blocker: 17 }, 0);
    expect(chooseDiceBeforeRoll({ ...blocked, legalActions: [{ type: 'roll' }, nine] })).toBeNull();
    const theirs = viewOf(withBuilding(makeCitiesMain(0), 1, OWN_CITY, 'city'), 0);
    expect(chooseDiceBeforeRoll({ ...theirs, legalActions: [{ type: 'roll' }, nine] })).toBeNull();
  });

  it('chooses the dice its own cities harvest, and the swap that brings them a better number', () => {
    const view = viewOf(citiesWithOwnCity(), 0);
    const position = readPosition(view);
    const bonus = (card: ProgressCardPlay) =>
      projectSolidAction(view, position, progress(card), WEIGHTS).bonus;
    expect(
      (
        [
          [4, 5],
          [3, 3],
          [1, 1],
        ] as const
      ).map((dice) => bonus({ kind: 'choose-dice', dice })),
    ).toEqual([2, 2, 0]);
    expect(
      [
        [17, 6],
        [6, 17],
        [17, 25],
        [6, 25],
        [17, 19],
      ].map(([first = 0, second = 0]) =>
        bonus({ kind: 'swap-number-tokens', tiles: [first, second] }),
      ),
    ).toEqual([-2, -2, 2, 0, -6]);
    expect(bonus({ kind: 'cheaper-improvement', track: 'science' })).toBe(IMPROVEMENT_LEVEL_VALUE);
    expect(
      projectSolidAction(
        viewOf(makeMainPhase(0), 0),
        position,
        progress({ kind: 'cheaper-improvement', track: 'science' }),
        WEIGHTS,
      ),
    ).toBe(position);
    expect(bonus({ kind: 'free-promotions', defenders: [1, 2] })).toBe(-2 * IDLE_DEFENDER_COST);
  });

  it('builds a city for one wheat and one ore less than a bought one', () => {
    const settled = withHand(withBuilding(makeCitiesMain(0), 0, OTHER_CORNER), 0, {
      wheat: 2,
      ore: 3,
    });
    const view = viewOf(settled, 0);
    const position = readPosition(view);
    const bought = projectAction(
      view,
      position,
      { type: 'place-city', vertex: OTHER_CORNER },
      WEIGHTS,
    );
    const cheap = projectSolidAction(
      view,
      position,
      progress({ kind: 'cheaper-city', vertex: OTHER_CORNER }),
      WEIGHTS,
    );
    expect([cheap.buildings, cheap.hand]).toEqual([bought.buildings, { wheat: 1, ore: 1 }]);
  });

  it('projects any other move as an Amateur would', () => {
    const view = viewOf(withHand(makeMainPhase(0), 0, { wood: 4 }), 0);
    const trade: Action = {
      type: 'trade-with-bank',
      give: { wood: 4 },
      receive: { ore: 1 },
    };
    const position = readPosition(view);
    expect(projectSolidAction(view, position, trade, WEIGHTS)).toEqual(
      projectAction(view, position, trade, WEIGHTS),
    );
  });
});
