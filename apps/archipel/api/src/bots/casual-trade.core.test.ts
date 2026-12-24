import { describe, expect, it } from 'vitest';
import type { HandCardCounts } from '@domain/board/board.types';
import { makeCitiesMain, withImprovement } from '@domain/cities/cities-fixture.test-utils';
import { BOT_STYLES } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import {
  changeSeat,
  makeMainPhase,
  withBuilding,
  withHand,
} from '@domain/rules/game-fixture.test-utils';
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

  it('gives away a card that pays for a road', () => {
    expect(answer({ wood: 1, brick: 1 }, { ore: 2 }, { brick: 1 })).toBe('accept');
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
