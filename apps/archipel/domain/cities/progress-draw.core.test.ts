import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import {
  makeCitiesMain,
  withCities,
  withCitiesSeat,
  withImprovement,
} from './cities-fixture.test-utils';
import { PROGRESS_DECKS } from './cities-setup.core';
import {
  countProgressCards,
  drawProgressCards,
  listProgressDrawers,
  readCardTrack,
  readRedDie,
} from './progress-draw.core';

function makeScholars(): GameState {
  return withImprovement(
    withImprovement(withImprovement(makeCitiesMain(2), 0, 'science', 1), 1, 'science', 3),
    3,
    'science',
    2,
  );
}

// @FollowsBlueprint test-pure-unit
describe('readCardTrack', () => {
  it('names the track whose deck holds the card', () => {
    expect([
      readCardTrack('free-roads'),
      readCardTrack('commodity-levy'),
      readCardTrack('spy'),
    ]).toEqual(['science', 'trade', 'politics']);
  });
});

describe('readRedDie', () => {
  it('reads the second die of the pair as the red die', () => {
    expect(readRedDie([5, 2])).toBe(2);
  });
});

describe('countProgressCards', () => {
  it('adds every card of a hand or a deck', () => {
    expect(countProgressCards({ 'free-roads': 2, spy: 1 })).toBe(3);
  });
});

describe('listProgressDrawers', () => {
  it('lists, from the roller on, each seat whose level reaches the red die', () => {
    const scholars = makeScholars();
    expect(listProgressDrawers(scholars, 'science', 1)).toEqual([3, 0, 1]);
    expect(listProgressDrawers(scholars, 'science', 2)).toEqual([3, 0, 1]);
    expect(listProgressDrawers(scholars, 'science', 3)).toEqual([3, 1]);
    expect(listProgressDrawers(scholars, 'science', 4)).toEqual([1]);
    expect(listProgressDrawers(scholars, 'science', 5)).toEqual([]);
    expect(listProgressDrawers(scholars, 'trade', 1)).toEqual([]);
  });

  it('skips a seat already holding four progress cards', () => {
    const full = withCitiesSeat(makeScholars(), 1, { progressCards: { 'free-roads': 4 } });
    expect(listProgressDrawers(full, 'science', 1)).toEqual([3, 0]);
    const three = withCitiesSeat(makeScholars(), 1, { progressCards: { 'free-roads': 3 } });
    expect(listProgressDrawers(three, 'science', 1)).toEqual([3, 0, 1]);
  });
});

describe('drawProgressCards', () => {
  it('hands each drawer its card, and reveals a victory point card as a point', () => {
    const drawn = drawProgressCards(
      makeScholars(),
      'science',
      2,
      [
        { seat: 3, card: 'free-roads' },
        { seat: 0, card: 'science-victory-point' },
        { seat: 1, card: 'free-roads' },
      ],
      5,
    );
    expect(drawn.cities?.seats.map((seat) => seat.progressCards)).toEqual([
      {},
      { 'free-roads': 1 },
      {},
      { 'free-roads': 1 },
    ]);
    expect(drawn.cities?.seats.map((seat) => seat.progressVictoryPoints)).toEqual([1, 0, 0, 0]);
    expect(drawn.cities?.progressDecks.science).toEqual({
      'choose-dice': 2,
      'swap-number-tokens': 2,
      'cheaper-improvement': 2,
      'free-city-wall': 1,
      'double-wheat': 2,
      'cheaper-city': 2,
      'double-ore': 2,
      'free-promotions': 2,
    });
  });

  it('draws only what is left when the deck runs short', () => {
    const short = withCities(makeScholars(), {
      progressDecks: { ...PROGRESS_DECKS, science: { 'double-ore': 1 } },
    });
    const drawn = drawProgressCards(short, 'science', 1, [{ seat: 3, card: 'double-ore' }], 5);
    expect(drawn.cities?.progressDecks.science).toEqual({});
  });

  it('throws on a record that draws the wrong count, for the wrong seat or a card the deck lacks', () => {
    const scholars = makeScholars();
    expect(() => drawProgressCards(scholars, 'science', 4, [], 5)).toThrow(
      new IllegalStateError('Record 5 draws 0 cards, not 1'),
    );
    expect(() =>
      drawProgressCards(scholars, 'science', 4, [{ seat: 0, card: 'free-roads' }], 5),
    ).toThrow(new IllegalStateError('Record 5 draws a free-roads for seat 0'));
    expect(() => drawProgressCards(scholars, 'science', 4, [{ seat: 1, card: 'spy' }], 5)).toThrow(
      new IllegalStateError('Record 5 draws a spy for seat 1'),
    );
  });
});
