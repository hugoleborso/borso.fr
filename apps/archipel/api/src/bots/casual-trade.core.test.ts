import { describe, expect, it } from 'vitest';
import type { HandCardCounts } from '@domain/board/board.types';
import {
  makeCitiesMain,
  makeDefender,
  withCities,
  withDefenders,
  withImprovement,
  withPath,
} from '@domain/cities/cities-fixture.test-utils';
import { BOT_STYLES } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import {
  changeSeat,
  makeMainPhase,
  withBuilding,
  withHand,
} from '@domain/rules/game-fixture.test-utils';
import { MAIN_ISLAND, listCoastalVertices, makeSeaMain } from '@domain/sea/sea-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import { answerCasually } from './casual-trade.core';

const SETTLED = withBuilding(makeMainPhase(1), 0, 30);

function answer(
  hand: HandCardCounts,
  give: HandCardCounts,
  receive: HandCardCounts,
  state: GameState = SETTLED,
) {
  return answerCasually(viewOf(withHand(state, 0, hand), 0), { give, receive }, 'cautious');
}

function sellBrick(state: GameState, brick = 2) {
  return answer({ brick }, { wood: 2 }, { brick: 1 }, state);
}

function sellPaper(state: GameState, paper: number) {
  return answer({ paper }, { ore: 2 }, { paper: 1 }, state);
}

// @FollowsBlueprint test-pure-unit
describe('answerCasually', () => {
  it('accepts two cards or more for one, even with a full hand and cards past the fourth', () => {
    expect(answer({ wood: 1 }, { ore: 2 }, { wood: 1 })).toBe('accept');
    expect(answer({ wood: 1 }, { ore: 3 }, { wood: 1 })).toBe('accept');
    expect(answer({ wood: 2 }, { brick: 3 }, { wood: 2 })).toBe('refuse');
    expect(answer({ wood: 9, ore: 4 }, { ore: 2 }, { wood: 1 })).toBe('accept');
  });

  it('refuses extra cards when the card asked breaks a purchase it can make now', () => {
    expect(answer({ wheat: 2, ore: 3 }, { wood: 2 }, { ore: 1 })).toBe('refuse');
    expect(answer({ wheat: 3, ore: 3 }, { wood: 2 }, { wheat: 1 })).toBe('accept');
    expect(answer({ wool: 1, wheat: 1, ore: 1 }, { wood: 2 }, { wool: 1 })).toBe('refuse');
  });

  it('refuses extra cards for the card of a defender it can build now', () => {
    const hand = { wool: 1, ore: 1 };
    const settled = withPath(withBuilding(makeCitiesMain(1), 0, 30), 0, [30, 29]);
    const sellOre = (state: GameState) => answer(hand, { wood: 2 }, { ore: 1 }, state);
    expect(sellOre(settled)).toBe('refuse');
    expect(answer({ wool: 1, ore: 2 }, { wood: 2 }, { ore: 1 }, settled)).toBe('accept');
    expect(sellOre(withBuilding(makeCitiesMain(1), 0, 30))).toBe('accept');
    expect(sellOre(withDefenders(settled, [makeDefender(0, 1)]))).toBe('refuse');
    const both = withDefenders(settled, [makeDefender(0, 1), makeDefender(0, 2)]);
    expect(sellOre(both)).toBe('accept');
  });

  it('refuses extra cards for the card of a city wall it can build now', () => {
    const city = withBuilding(withBuilding(makeCitiesMain(1), 1, 0), 0, 30, 'city');
    expect(sellBrick(city)).toBe('refuse');
    expect(sellBrick(city, 3)).toBe('accept');
    expect(sellBrick(withCities(city, { cityWalls: [30] }))).toBe('accept');
    expect(sellBrick(withBuilding(makeCitiesMain(1), 0, 30))).toBe('accept');
  });

  it('keeps its city even when a lesser purchase stays within its reach', () => {
    const settled = withPath(withBuilding(makeCitiesMain(1), 0, 30), 0, [30, 29]);
    const table = withBuilding(settled, 0, 0, 'city');
    const hand = { wheat: 2, ore: 3, wool: 1, brick: 2 };
    expect(answer(hand, { wood: 3 }, { ore: 1 }, table)).toBe('refuse');
  });

  it('gives away a card that pays for a road', () => {
    expect(answer({ wood: 1, brick: 1 }, { ore: 2 }, { brick: 1 })).toBe('accept');
  });

  it('gives away a card that pays for a ship it can place now', () => {
    const start = makeSeaMain(0);
    const [harbour = 0] = listCoastalVertices(start, MAIN_ISLAND);
    const table = withHand(withBuilding(start, 0, harbour), 0, { wood: 1, wool: 1 });
    const placed = viewOf(table, 0).legalActions.filter(({ type }) => type === 'place-ship');
    expect(placed.length).toBeGreaterThan(0);
    const terms = { give: { ore: 2 }, receive: { wool: 1 } };
    expect(answerCasually(viewOf(table, 0), terms, 'cautious')).toBe('accept');
  });

  it('keeps no card for a purchase its supply has run out of', () => {
    const spent = changeSeat(SETTLED, 0, {
      supply: { roads: 0, settlements: 0, cities: 0, ships: 0 },
    });
    expect(answer({ wheat: 2, ore: 3 }, { wood: 2 }, { ore: 1 }, spent)).toBe('accept');
  });

  it('refuses extra cards for a commodity that pays an improvement of its city', () => {
    const settled = withBuilding(makeCitiesMain(1), 0, 30);
    const city = withBuilding(makeCitiesMain(1), 0, 30, 'city');
    const theirs = withBuilding(makeCitiesMain(1), 1, 30, 'city');
    expect(sellPaper(city, 1)).toBe('refuse');
    expect(sellPaper(city, 2)).toBe('accept');
    expect(sellPaper(settled, 1)).toBe('accept');
    expect(sellPaper(theirs, 1)).toBe('accept');
    expect(sellPaper(withBuilding(city, 1, 0), 1)).toBe('refuse');
    expect(sellPaper(withImprovement(city, 0, 'science', 4), 5)).toBe('refuse');
    expect(sellPaper(withImprovement(city, 0, 'science', 5), 6)).toBe('accept');
  });

  it('accepts one for one when it serves its next purchase and the card asked does not', () => {
    const hand = { wheat: 1, ore: 1, wood: 1 };
    expect(answer(hand, { wool: 1 }, { wood: 1 })).toBe('accept');
    expect(answer(hand, { brick: 1 }, { wood: 1 })).toBe('refuse');
    expect(answer(hand, { wool: 1 }, { ore: 1 })).toBe('refuse');
    expect(answer({ ...hand, wood: 2 }, { wool: 1 }, { wood: 2 })).toBe('refuse');
  });

  it('serves the purchase it still lacks cards for when it can pay another one', () => {
    const hand = { wool: 1, wheat: 1, ore: 1, wood: 1 };
    expect(answer(hand, { ore: 1 }, { wood: 1 })).toBe('accept');
  });

  it('serves the purchase that lacks the fewest cards', () => {
    const hand = { wool: 1, ore: 1, brick: 1 };
    expect(answer(hand, { wheat: 1 }, { brick: 1 })).toBe('accept');
    expect(answer(hand, { ore: 1 }, { brick: 1 })).toBe('refuse');
  });

  it('serves no purchase when it can already make them all', () => {
    const hand = { wool: 1, wheat: 3, ore: 4, wood: 1 };
    expect(answer(hand, { brick: 1 }, { wood: 1 })).toBe('refuse');
  });

  it('breaks a purchase only for a better one the trade completes', () => {
    const card = { wool: 1, wheat: 2, ore: 2 };
    expect(answer(card, { ore: 1 }, { wool: 1 })).toBe('accept');
    expect(answer(card, { wood: 1 }, { wool: 1 })).toBe('refuse');
    const road = { wood: 1, brick: 1, wheat: 2, ore: 2 };
    expect(answer(road, { ore: 1 }, { wood: 1 })).toBe('accept');
    const city = { wool: 1, wheat: 2, ore: 3 };
    expect(answer(city, { wood: 3 }, { ore: 1 })).toBe('refuse');
  });

  it('refuses in every style extra cards that break a development card', () => {
    const view = viewOf(withHand(SETTLED, 0, { wool: 1, wheat: 1, ore: 1 }), 0);
    const terms = { give: { wood: 3 }, receive: { wool: 1 } };
    expect(BOT_STYLES.map((style) => answerCasually(view, terms, style))).toEqual([
      'refuse',
      'refuse',
      'refuse',
    ]);
  });

  it('judges by value what is neither generous nor useful', () => {
    const view = viewOf(withHand(SETTLED, 0, { wheat: 2, ore: 2, wood: 2 }), 0);
    const terms = { give: { ore: 1 }, receive: { wood: 2 } };
    expect(answerCasually(view, terms, 'builder')).toBe('accept');
    const useless = { give: { brick: 1 }, receive: { wood: 2 } };
    expect(answerCasually(view, useless, 'builder')).toBe('refuse');
  });
});
