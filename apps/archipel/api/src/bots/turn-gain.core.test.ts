import { describe, expect, it } from 'vitest';
import { requireAt, requireVertex } from '@domain/board/board-graph.core';
import type { Defender } from '@domain/cities/cities.types';
import {
  makeCitiesMain,
  makeDefender,
  withCities,
  withCitiesSeat,
  withDefenders,
  withImprovement,
} from '@domain/cities/cities-fixture.test-utils';
import type { DevelopmentCardCounts, GameState } from '@domain/game-state.types';
import {
  changeSeat,
  listPathEdges,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
  withHand,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import { STARTING_SUPPLY } from '@domain/rules/initial-state.core';
import { findIslandOfVertex } from '@domain/sea/island.core';
import {
  listSeaEdgesAt,
  MAIN_ISLAND,
  makeSeaMain,
  withShips,
} from '@domain/sea/sea-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import { canWinInATurn, countMostPointsInATurn } from './turn-gain.core';

const FOUR_ROADS: readonly number[] = [30, 29, 19, 18, 8];
const THREE_ROADS = FOUR_ROADS.slice(0, -1);
const NO_ROOM = { settlements: 0, cities: 0 };
const NO_LINKS = { ...NO_ROOM, roads: 0 };

function withDeck(state: GameState, developmentCards: DevelopmentCardCounts): GameState {
  return { ...state, decks: { ...state.decks, developmentCards } };
}

function withPath(state: GameState, seat: number, path: readonly number[]): GameState {
  return withRoads(state, seat, listPathEdges(state, path));
}

function withSupply(state: GameState, change: Partial<typeof STARTING_SUPPLY>): GameState {
  return changeSeat(state, 1, { supply: { ...STARTING_SUPPLY, ships: 0, ...change } });
}

function countGain(state: GameState, handCount: number): number {
  return countMostPointsInATurn(viewOf(state, 0), 1, handCount);
}

function listGains(state: GameState, ...handCounts: readonly number[]): number[] {
  return handCounts.map((handCount) => countGain(state, handCount));
}

const plain = withDeck(makeMainPhase(0), {});
const cities = withDeck(makeCitiesMain(0), {});

// @FollowsBlueprint test-pure-unit
describe('countMostPointsInATurn on the buildings', () => {
  it('counts the city its hand can pay, once per settlement and per city left', () => {
    const settled = withBuilding(plain, 1, 30);
    expect(listGains(settled, 0, 4, 5)).toEqual([0, 0, 1]);
    const boxed = withSupply(withBuilding(settled, 1, 12), { roads: 0 });
    expect(listGains(boxed, 9, 10, 15)).toEqual([1, 2, 2]);
    expect(countGain(withSupply(boxed, { roads: 0, cities: 1 }), 10)).toBe(1);
    expect(countGain(withBuilding(plain, 1, 30, 'city'), 5)).toBe(0);
    expect(countGain(withBuilding(plain, 0, 30), 5)).toBe(0);
  });

  it('counts the settlement on an open corner of its road, then its upgrade', () => {
    const open = withSupply(withPath(plain, 1, [30, 29]), { roads: 0 });
    expect(listGains(open, 3, 4, 9)).toEqual([0, 1, 2]);
    expect(countGain(withBuilding(withBuilding(open, 0, 25), 0, 19), 4)).toBe(0);
  });

  it('counts the settlement a new road leads to, one per road laid', () => {
    const near = withSupply(withPath(withBuilding(plain, 1, 30, 'city'), 1, [30, 29]), {
      cities: 0,
      roads: 2,
    });
    expect(listGains(near, 5, 6, 11, 12)).toEqual([0, 1, 1, 2]);
    const far = withSupply(withBuilding(plain, 1, 30, 'city'), { cities: 0, roads: 2 });
    expect(listGains(far, 7, 8)).toEqual([0, 1]);
  });

  it('needs an upgrade to give a settlement back once every one is placed', () => {
    const placed = withPath(withBuilding(plain, 1, 12), 1, [30, 29]);
    const full = withSupply(placed, { roads: 0, settlements: 0 });
    expect(listGains(full, 4, 5, 9)).toEqual([0, 1, 2]);
  });
});

describe('countMostPointsInATurn on the awards', () => {
  it('counts the longest road its hand can finish', () => {
    const line = withSupply(withPath(plain, 1, FOUR_ROADS), { ...NO_ROOM, roads: 11 });
    expect(listGains(line, 1, 2)).toEqual([0, 2]);
    expect(countGain(withSupply(line, { ...NO_ROOM, roads: 0 }), 2)).toBe(0);
    const held = { ...line, awards: { ...line.awards, longestRoad: 1 } };
    expect(countGain(held, 2)).toBe(0);
  });

  it('needs one road more than the longest rival road, unless a corner in its reach can cut it', () => {
    const line = withSupply(withPath(plain, 1, FOUR_ROADS), { ...NO_ROOM, roads: 11 });
    const rival = withPath(line, 2, [52, 46, 43, 44, 41, 42]);
    expect(listGains(rival, 3, 4)).toEqual([0, 2]);
    const crossed = withPath(line, 2, [6, 7, 12, 20, 24, 33]);
    expect(listGains(crossed, 1, 2)).toEqual([0, 2]);
    expect(listGains(withBuilding(crossed, 2, 7), 3, 4)).toEqual([0, 2]);
  });

  it('cuts a rival road with a defender where the city expansion is on and no building stands', () => {
    const crossing = (table: GameState): GameState => {
      const line = withPath(withBuilding(table, 1, 15, 'city'), 1, [14, 15, 16, 17, 3, 4]);
      const rival = withPath(line, 2, [0, 1, 2, 14, 19, 29, 30]);
      return withSupply({ ...rival, awards: { ...rival.awards, longestRoad: 2 } }, NO_LINKS);
    };
    expect(countGain(crossing(cities), 2)).toBe(2);
    expect(countGain(crossing(plain), 2)).toBe(0);
    expect(countGain(withBuilding(crossing(cities), 2, 14), 2)).toBe(0);
  });

  it('counts the card a ready defender beside the robber steals', () => {
    const boxed = withSupply(withBuilding(cities, 1, 30), { roads: 0 });
    const blocker = requireAt(requireVertex(boxed.board, 29).tiles, 0);
    const settled = { ...boxed, blocker };
    const awayFromBlocker = boxed.board.vertices.findIndex(({ tiles }) => !tiles.includes(blocker));
    const guardedBy = (change: Partial<Defender>): GameState =>
      withDefenders(settled, [makeDefender(1, 29, { isActive: true, ...change })]);
    expect(listGains(guardedBy({}), 3, 4)).toEqual([0, 1]);
    expect(countGain(guardedBy({ isActive: false }), 4)).toBe(0);
    expect(countGain(guardedBy({ seat: 2 }), 4)).toBe(0);
    expect(countGain(guardedBy({ vertex: awayFromBlocker }), 4)).toBe(0);
    expect(countGain(settled, 4)).toBe(0);
  });

  it('counts its own line against the rivals only', () => {
    const line = withPath(plain, 1, [...FOUR_ROADS, 7]);
    const built = withBuilding(withBuilding(line, 1, 29, 'city'), 1, 18, 'city');
    const crossed = withPath(built, 2, [13, 6, 7, 12, 20, 24, 33]);
    const held = { ...crossed, awards: { ...crossed.awards, longestRoad: 2 } };
    expect(countGain(withSupply(held, { ...NO_ROOM, roads: 0 }), 0)).toBe(2);
  });

  it('counts the largest army a held card can take', () => {
    const veteran = changeSeat(withDevelopmentCards(plain, 1, { knight: 1 }), 1, {
      playedKnights: 2,
    });
    expect(countGain(veteran, 0)).toBe(2);
    expect(countGain(withDevelopmentCards(veteran, 1, { knight: 2 }), 0)).toBe(3);
    expect(countGain(changeSeat(veteran, 1, { playedKnights: 1 }), 0)).toBe(1);
    expect(countGain(withDevelopmentCards(veteran, 1, {}), 0)).toBe(0);
  });
});

describe('countMostPointsInATurn on the development cards', () => {
  it('counts each held card as a point, up to the five the deck holds', () => {
    expect(countGain(withDevelopmentCards(plain, 1, { knight: 3 }), 0)).toBe(3);
    expect(countGain(withDevelopmentCards(plain, 1, { knight: 7 }), 0)).toBe(5);
  });

  it('counts a point for each card it can buy while the deck lasts', () => {
    expect(listGains(withDeck(plain, { knight: 14 }), 2, 3, 6, 18)).toEqual([0, 1, 2, 5]);
    expect(countGain(withDeck(plain, { knight: 1 }), 6)).toBe(1);
  });

  it('counts the two roads or the two cards a held card can bring', () => {
    const line = withSupply(withPath(plain, 1, THREE_ROADS), { ...NO_ROOM, roads: 12 });
    expect(countGain(withDevelopmentCards(line, 1, { knight: 1 }), 0)).toBe(2);
    expect(countGain(withDevelopmentCards(line, 1, { knight: 2 }), 0)).toBe(3);
    const twoRoads = withSupply(withPath(plain, 1, THREE_ROADS.slice(0, -1)), {
      ...NO_ROOM,
      roads: 13,
    });
    expect(countGain(withDevelopmentCards(twoRoads, 1, { knight: 1 }), 0)).toBe(1);
    expect(countGain(withDevelopmentCards(twoRoads, 1, { knight: 1 }), 2)).toBe(2);
  });
});

describe('countMostPointsInATurn on a monopoly', () => {
  it('leaves out the pile a monopoly could take', () => {
    const holding = withDevelopmentCards(withDeck(plain, { knight: 5 }), 1, { monopoly: 1 });
    expect(countGain(withHand(holding, 2, { ore: 12 }), 1)).toBe(countGain(holding, 1));
  });
});

describe('countMostPointsInATurn at sea', () => {
  const sea = withDeck(makeSeaMain(0), {});
  const isAway = (corner: number): boolean => {
    const island = findIslandOfVertex(sea.board, corner);
    return island !== null && island !== MAIN_ISLAND && listSeaEdgesAt(sea, corner).length > 0;
  };
  const far = sea.board.vertices.find(({ id }) => isAway(id))?.id ?? 0;
  const [firstEdge = 0] = listSeaEdgesAt(sea, far);
  const landed = withSupply(withShips(withBuilding(sea, 1, 30, 'city'), 1, [firstEdge]), {
    cities: 0,
    roads: 0,
  });

  it('counts the bonus of the first settlement on another island', () => {
    expect(listGains(landed, 3, 4)).toEqual([0, 2]);
    const island = findIslandOfVertex(sea.board, far);
    const settled =
      sea.board.vertices.find(
        ({ id, neighbours }) =>
          id !== far && !neighbours.includes(far) && findIslandOfVertex(sea.board, id) === island,
      )?.id ?? 0;
    expect(countGain(withBuilding(landed, 1, settled, 'city'), 4)).toBe(1);
    expect(countGain(withBuilding(landed, 0, settled, 'city'), 4)).toBe(2);
  });

  it('counts the ships it may still launch as links', () => {
    const inland = withSupply(withBuilding(sea, 1, 30, 'city'), { cities: 0, roads: 0, ships: 2 });
    expect(listGains(inland, 7, 8)).toEqual([0, 1]);
  });

  it('counts the two cards a held card can bring towards it', () => {
    const holding = withDevelopmentCards(landed, 1, { knight: 1 });
    expect(listGains(holding, 1, 2)).toEqual([1, 2]);
  });
});

describe('countMostPointsInATurn with the city expansion', () => {
  const city = withSupply(withBuilding(cities, 1, 30, 'city'), { ...NO_ROOM, roads: 0 });
  const other = withBuilding(city, 0, 12, 'city');

  function holdMetropolis(level: number, seat: number): GameState {
    const improved = withImprovement(other, 1, 'science', 3);
    return withCities(withImprovement(improved, seat, 'science', level), {
      metropolises: [{ track: 'science', vertex: 12, seat }],
    });
  }

  it('counts the metropolis its levels lead to', () => {
    expect(listGains(withImprovement(city, 1, 'science', 3), 3, 4)).toEqual([0, 2]);
    expect(listGains(withImprovement(city, 1, 'politics', 2), 6, 7)).toEqual([0, 2]);
  });

  it('takes the metropolis of a rival with one level more, never from the top level', () => {
    expect(listGains(holdMetropolis(4, 0), 8, 9)).toEqual([0, 2]);
    const topped = withImprovement(holdMetropolis(5, 0), 1, 'science', 5);
    expect(countGain(topped, 9)).toBe(0);
    expect(countGain(holdMetropolis(4, 1), 9)).toBe(0);
  });

  it('counts the merchant once it can hold his card', () => {
    const holding = withCitiesSeat(city, 1, { progressCards: { 'place-merchant': 1 } });
    expect(countGain(holding, 0)).toBe(0);
    const trading = withImprovement(holding, 1, 'trade', 1);
    expect(countGain(trading, 0)).toBe(1);
    expect(countGain(withImprovement(city, 1, 'trade', 1), 0)).toBe(0);
    expect(countGain(withCities(trading, { merchant: { tile: 0, seat: 1 } }), 0)).toBe(0);
    expect(countGain(withCities(trading, { merchant: { tile: 0, seat: 0 } }), 0)).toBe(1);
  });

  it('counts the cards and the roads the other progress cards can bring', () => {
    const settled = withSupply(withBuilding(cities, 1, 30), {
      settlements: 0,
      cities: 1,
      roads: 0,
    });
    const holding = (count: number, level = 0) =>
      withImprovement(
        withCitiesSeat(settled, 1, { progressCards: { spy: count } }),
        1,
        'trade',
        level,
      );
    expect(listGains(holding(1), 1, 2)).toEqual([0, 1]);
    expect(countGain(holding(2), 0)).toBe(1);
    expect(listGains(holding(2, 1), 1, 2)).toEqual([1, 2]);
    const line = withSupply(withPath(cities, 1, THREE_ROADS), { ...NO_ROOM, roads: 12 });
    const roads = (count: number, level: number) =>
      withImprovement(
        withCitiesSeat(line, 1, { progressCards: { spy: count } }),
        1,
        'trade',
        level,
      );
    expect(countGain(roads(1, 0), 0)).toBe(2);
    expect(countGain(roads(2, 1), 0)).toBe(3);
  });
});

describe('canWinInATurn', () => {
  it('compares the points it shows and the most it could add with the target', () => {
    const settled = withBuilding(plain, 1, 30);
    const targeting = (pointTarget: number) =>
      viewOf({ ...settled, settings: { ...settled.settings, pointTarget } }, 0);
    expect(canWinInATurn(targeting(2), 1, 5)).toBe(true);
    expect(canWinInATurn(targeting(2), 1, 4)).toBe(false);
    expect(canWinInATurn(targeting(3), 1, 5)).toBe(false);
  });
});
