import { describe, expect, it, vi } from 'vitest';
import type { Board } from '@domain/board/board.types';
import type { Building, Road } from '@domain/game-state.types';
import { makeDefender } from '@domain/cities/cities-fixture.test-utils';
import { makeLobby } from '@domain/rules/game-fixture.test-utils';
import { STARTING_SUPPLY } from '@domain/rules/initial-state.core';
import type { BotPosition } from './bot-position.types';
import { STYLE_WEIGHTS } from './bot-styles.core';
import { isFreeSpot, measureRoadLength, scoreGreedyValue, scoreSpot } from './greedy-value.core';

const BOARD = makeLobby().board;
const WEIGHTS = STYLE_WEIGHTS.merchant;
const DESERT = 16;
const WHEAT_SIX = 23;

function makePosition(overrides: Partial<BotPosition> = {}): BotPosition {
  return {
    seat: 0,
    board: BOARD,
    buildings: [],
    roads: [],
    defended: [],
    blocker: DESERT,
    hand: {},
    developmentCards: {},
    playedKnights: 0,
    supply: STARTING_SUPPLY,
    victoryPoints: 0,
    handLimit: 7,
    developmentDeck: 25,
    opponentCount: 3,
    bonus: 0,
    ...overrides,
  };
}

function settle(vertex: number, seat = 0, kind: Building['kind'] = 'settlement'): Building {
  return { vertex, seat, kind };
}

function road(edge: number, seat = 0): Road {
  return { edge, seat };
}

function score(overrides: Partial<BotPosition>): number {
  return scoreGreedyValue(makePosition(overrides), WEIGHTS);
}

function withGoldDesert(board: Board): Board {
  return {
    ...board,
    tiles: board.tiles.map((tile) =>
      tile.id === DESERT
        ? { ...tile, face: { kind: 'revealed', terrain: 'gold', numberToken: 8 } }
        : tile,
    ),
  };
}

// @FollowsBlueprint test-pure-unit
describe('scoreSpot', () => {
  it('weighs the pips of each tile by its resource and adds one for a port', () => {
    expect(scoreSpot(BOARD, 30, WEIGHTS)).toBeCloseTo(4 + 5 * 1.15 + 4 * 1.15);
    expect(scoreSpot(BOARD, 0, WEIGHTS)).toBeCloseTo(5 + 3 + 1);
    expect(scoreSpot(BOARD, 27, WEIGHTS)).toBe(0);
  });

  it('weighs a gold field like the best resource of the style', () => {
    expect(scoreSpot(withGoldDesert(BOARD), 27, WEIGHTS)).toBeCloseTo(5 * 1.15);
    expect(scoreSpot(withGoldDesert(BOARD), 27, STYLE_WEIGHTS.builder)).toBeCloseTo(5 * 1.55);
  });
});

describe('isFreeSpot', () => {
  it('needs land, an empty corner and empty neighbours', () => {
    expect(isFreeSpot(makePosition(), 30)).toBe(true);
    expect(isFreeSpot(makePosition(), 4)).toBe(true);
    expect(isFreeSpot(makePosition({ buildings: [settle(30, 1)] }), 30)).toBe(false);
    expect(isFreeSpot(makePosition({ buildings: [settle(29, 1)] }), 30)).toBe(false);
  });

  it('refuses a corner where a defender stands, and keeps the corners beside it', () => {
    expect(isFreeSpot(makePosition({ defended: [makeDefender(0, 30)] }), 30)).toBe(false);
    expect(isFreeSpot(makePosition({ defended: [makeDefender(1, 30)] }), 29)).toBe(true);
  });

  it('refuses a corner with no land tile around it', () => {
    const drowned: Board = {
      ...BOARD,
      tiles: BOARD.tiles.map((tile) => ({
        ...tile,
        face: { kind: 'revealed', terrain: 'sea', numberToken: null },
      })),
    };
    expect(isFreeSpot(makePosition({ board: drowned }), 30)).toBe(false);
  });
});

describe('measureRoadLength', () => {
  it('follows the longest trail of its own roads, stopped by an opponent building', () => {
    const trail = [road(37), road(49), road(50)];
    expect(measureRoadLength(makePosition({ roads: trail }))).toBe(3);
    expect(measureRoadLength(makePosition({ roads: [...trail, road(36, 1)] }))).toBe(3);
    expect(measureRoadLength(makePosition({ roads: trail, buildings: [settle(30, 1)] }))).toBe(2);
    expect(measureRoadLength(makePosition({ roads: trail, buildings: [settle(30, 0)] }))).toBe(3);
    expect(measureRoadLength(makePosition())).toBe(0);
  });

  it('is cut by a rival defender, and never by its own', () => {
    const roads = [road(37), road(49), road(50)];
    expect(measureRoadLength(makePosition({ roads, defended: [makeDefender(1, 30)] }))).toBe(2);
    expect(measureRoadLength(makePosition({ roads, defended: [makeDefender(0, 30)] }))).toBe(3);
  });

  it('takes the longer branch of a fork', () => {
    const fork = [road(37), road(49), road(36), road(41)];
    expect(measureRoadLength(makePosition({ roads: fork }))).toBe(3);
  });

  it('follows one network once, however many moves leave it as it is', () => {
    const roads = [road(37), road(49), road(50)];
    const readRoads = vi.spyOn(roads, 'filter');
    const position = makePosition({ roads });
    expect(measureRoadLength(position)).toBe(3);
    expect(measureRoadLength({ ...position, hand: { wood: 1 }, bonus: 2 })).toBe(3);
    expect(readRoads).toHaveBeenCalledTimes(1);
    expect(measureRoadLength({ ...position, seat: 1 })).toBe(0);
  });

  it('follows it again when a rival building or a rival defender cuts it', () => {
    const position = makePosition({ roads: [road(37), road(49), road(50)] });
    expect(measureRoadLength(position)).toBe(3);
    expect(measureRoadLength({ ...position, buildings: [settle(30, 1)] })).toBe(2);
    expect(measureRoadLength(position)).toBe(3);
    expect(measureRoadLength({ ...position, defended: [makeDefender(1, 30)] })).toBe(2);
  });
});

describe('scoreGreedyValue', () => {
  it('is worth nothing for an empty seat and ten per point', () => {
    expect(score({})).toBe(0);
    expect(score({ victoryPoints: 3 })).toBe(30);
    expect(score({ bonus: 1.5 })).toBe(1.5);
  });

  it('counts own production by resource weight, distinct resources and doubles a city', () => {
    const settlement = 0.9 * (4 + 9 * 1.15) + 2 * 1.5;
    expect(score({ buildings: [settle(30)] })).toBeCloseTo(settlement);
    expect(score({ buildings: [settle(30, 0, 'city')] })).toBeCloseTo(
      0.9 * 2 * (4 + 9 * 1.15) + 2 * 1.5,
    );
  });

  it('loses the production of the tile under the blocker', () => {
    expect(score({ buildings: [settle(30)], blocker: WHEAT_SIX })).toBeCloseTo(
      0.9 * (4 + 4 * 1.15) + 2 * 1.5,
    );
  });

  it('counts a gold field at the best weight without a distinct resource', () => {
    const gold = { board: withGoldDesert(BOARD), buildings: [settle(27)] };
    expect(score({ ...gold, blocker: 0 })).toBeCloseTo(0.9 * 5 * 1.15);
    expect(score(gold)).toBe(0);
  });

  it('subtracts the average production of the opponents', () => {
    const opponent = 4 + 9 * 1.15;
    expect(score({ buildings: [settle(30, 1)] })).toBeCloseTo((-0.35 * opponent) / 3);
    expect(score({ buildings: [settle(30, 1)], opponentCount: 0 })).toBeCloseTo(-0.35 * opponent);
  });

  it('adds a share of the production its own two for one port trades', () => {
    expect(score({ buildings: [settle(50)] })).toBeCloseTo(
      0.9 * (3 * 1.15 + 3 * 0.85) + 2 * 1.5 + 0.15 * 3,
    );
    const opponentPenalty = (0.35 * 3 * 0.85) / 3;
    expect(score({ buildings: [settle(51), settle(53, 1)] })).toBeCloseTo(
      score({ buildings: [settle(51)] }) - opponentPenalty,
    );
  });

  it('values the free spots its roads reach and the ones a road away', () => {
    const reach = 1.2 * 2 + 0.4 * 3 + 0.15 * scoreSpot(BOARD, 30, WEIGHTS) + 0.08 * 12.65 + 0.25;
    expect(score({ roads: [road(37)] })).toBeCloseTo(reach);
    expect(
      score({ roads: [road(37)], supply: { ...STARTING_SUPPLY, settlements: 0 } }),
    ).toBeCloseTo(0.25);
  });

  it('caps the reached spots and skips a spot whose edge an opponent road holds', () => {
    const opened = score({ roads: [road(37), road(49), road(54)] });
    const capped = score({ roads: [road(37), road(49), road(54), road(41)] });
    expect(capped - opened).toBeLessThan(1.2);
    expect(score({ roads: [road(3), road(4, 1)] })).toBeCloseTo(score({ roads: [road(3)] }) - 0.4);
    const blocked = score({ roads: [road(37), road(36, 1)] });
    const reachWithoutNineteen = 1.2 * 2 + 0.4 * 3 + 0.15 * scoreSpot(BOARD, 30, WEIGHTS);
    expect(blocked).toBeCloseTo(reachWithoutNineteen + 0.08 * 12.65 + 0.25);
  });

  it('reaches no spot past a rival defender, and still reaches past its own', () => {
    const roads = [road(37)];
    const scoreGuarded = (seat: number): number =>
      score({
        roads,
        defended: [makeDefender(seat, 29), makeDefender(seat, 30)],
      });
    const near = 0.4 * 3 + 0.08 * 12.65;
    expect(scoreGuarded(1)).toBeCloseTo(0.25);
    expect(scoreGuarded(0)).toBeCloseTo(near + 0.25);
  });

  it('counts the near spots only when it reaches none on its roads', () => {
    const spot = scoreSpot(BOARD, 32, WEIGHTS);
    const position = makePosition({
      roads: [road(37)],
      buildings: [settle(19, 1), settle(25, 1), settle(38, 1)],
    });
    expect(scoreGreedyValue(position, WEIGHTS)).toBeCloseTo(
      0.4 + 0.08 * spot + 0.25 - (0.35 * (4 + 4 + 0.85 + 1 * 5.75 + 4 + 5.75 + 4.6 + 2.3)) / 3,
    );
  });

  it('counts the knights played and held and the other playable cards', () => {
    expect(score({ playedKnights: 2 })).toBeCloseTo(1.2);
    expect(
      score({
        developmentCards: {
          knight: 1,
          'road-building': 1,
          'year-of-plenty': 1,
          monopoly: 1,
          'victory-point': 2,
        },
      }),
    ).toBeCloseTo(1.0 + 3 * 1.4);
  });

  it('values up to four cards of each resource and punishes a hand over the limit', () => {
    expect(score({ hand: { wood: 5, paper: 1 } })).toBeCloseTo(1.0);
    expect(score({ hand: { wood: 5, brick: 3 } })).toBeCloseTo(1.75 - 0.6);
    expect(score({ hand: { wood: 5, brick: 3 }, handLimit: 8 })).toBeCloseTo(1.75);
  });

  it('adds the readiness of a city, a reachable settlement and a card', () => {
    const cityHand = { wheat: 2, ore: 3 };
    const held = 0.25 * 5;
    const withSettlement = score({ buildings: [settle(30)], hand: {} });
    expect(score({ buildings: [settle(30)], hand: cityHand }) - withSettlement).toBeCloseTo(
      held + 3.0,
    );
    expect(
      score({
        buildings: [settle(30)],
        hand: cityHand,
        supply: { ...STARTING_SUPPLY, cities: 0 },
      }) - withSettlement,
    ).toBeCloseTo(held);
    expect(score({ hand: cityHand })).toBeCloseTo(held);
    const theirs = score({ buildings: [settle(30, 1)], hand: {} });
    expect(score({ buildings: [settle(30, 1)], hand: cityHand }) - theirs).toBeCloseTo(held);
    const city = score({ buildings: [settle(30, 0, 'city')], hand: {} });
    expect(score({ buildings: [settle(30, 0, 'city')], hand: cityHand }) - city).toBeCloseTo(held);
    const cardHand = { wool: 1, wheat: 1, ore: 1 };
    expect(score({ hand: cardHand })).toBeCloseTo(0.75 + 0.8);
    expect(score({ hand: cardHand, developmentDeck: 0 })).toBeCloseTo(0.75);
    const settlementHand = { wood: 1, brick: 1, wheat: 1, wool: 1 };
    const roads = { roads: [road(37)] };
    expect(score({ ...roads, hand: settlementHand }) - score(roads)).toBeCloseTo(1.0 + 2.5);
    expect(score({ hand: settlementHand })).toBeCloseTo(1.0);
    const spent = { ...roads, supply: { ...STARTING_SUPPLY, settlements: 0 } };
    expect(score({ ...spent, hand: settlementHand }) - score(spent)).toBeCloseTo(1.0);
  });
});
