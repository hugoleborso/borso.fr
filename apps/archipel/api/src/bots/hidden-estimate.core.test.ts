import { describe, expect, it } from 'vitest';
import type { HandCardCounts } from '@domain/board/board.types';
import type { DicePair } from '@domain/dice.types';
import type { GameState, TradeAnswer, TradeOffer } from '@domain/game-state.types';
import {
  changeSeat,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
  withHand,
} from '@domain/rules/game-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import {
  estimateDevelopmentDeck,
  estimateHand,
  measureChanceToHold,
  measureResourceMix,
  shareOut,
} from './hidden-estimate.core';

const BRICK_WHEAT_CORNER = 30;
const DESERT_CORNER = 25;

function rolled(state: GameState, rolls: readonly DicePair[]): GameState {
  return {
    ...state,
    diceHistory: rolls.map((dice, index) => ({ revision: index, dice, eventDie: null, roller: 0 })),
  };
}

// @FollowsBlueprint test-pure-unit
describe('measureResourceMix', () => {
  it('weighs each tile of a seat by its pips, twice for a city, and nothing for others', () => {
    const settled = withBuilding(withBuilding(makeMainPhase(0), 1, BRICK_WHEAT_CORNER), 2, 0);
    expect(measureResourceMix(viewOf(settled, 0), 1)).toEqual({
      wood: 0,
      brick: 4,
      wheat: 9,
      wool: 0,
      ore: 0,
    });
    const desert = withBuilding(makeMainPhase(0), 1, DESERT_CORNER);
    expect(measureResourceMix(viewOf(desert, 0), 1)).toEqual({
      wood: 0,
      brick: 4,
      wheat: 5,
      wool: 0,
      ore: 0,
    });
    const city = withBuilding(makeMainPhase(0), 1, BRICK_WHEAT_CORNER, 'city');
    expect(measureResourceMix(viewOf(city, 0), 1)).toMatchObject({ brick: 8, wheat: 18 });
  });

  it('counts each roll seen of a tile total as one more pip', () => {
    const settled = withBuilding(makeMainPhase(0), 1, BRICK_WHEAT_CORNER);
    const seen = rolled(settled, [
      [4, 5],
      [3, 6],
      [1, 1],
    ]);
    expect(measureResourceMix(viewOf(seen, 0), 1)).toMatchObject({ brick: 6, wheat: 9 });
  });
});

describe('shareOut', () => {
  it('shares a total by weight and gives the rest to the largest remainders', () => {
    expect(
      shareOut(5, ['wood', 'brick', 'ore'] as const, (key) => ({ wood: 1, brick: 2, ore: 2 })[key]),
    ).toEqual({
      wood: 1,
      brick: 2,
      ore: 2,
    });
    expect(
      shareOut(4, ['wood', 'brick', 'ore'] as const, (key) => ({ wood: 1, brick: 1, ore: 2 })[key]),
    ).toEqual({
      wood: 1,
      brick: 1,
      ore: 2,
    });
    expect(
      shareOut(2, ['wood', 'brick', 'ore'] as const, (key) => ({ wood: 1, brick: 3, ore: 2 })[key]),
    ).toEqual({
      wood: 0,
      brick: 1,
      ore: 1,
    });
  });

  it('shares evenly when no key weighs anything', () => {
    expect(shareOut(4, ['wood', 'brick', 'ore'] as const, () => 0)).toEqual({
      wood: 2,
      brick: 1,
      ore: 1,
    });
  });
});

describe('estimateHand', () => {
  it('spreads the public card count of a seat over what it produces', () => {
    const settled = withHand(withBuilding(makeMainPhase(0), 1, BRICK_WHEAT_CORNER), 1, {
      ore: 6,
      paper: 1,
    });
    expect(estimateHand(viewOf(settled, 0), 1)).toEqual({
      brick: 2,
      wheat: 5,
    });
  });

  it('holds the cards a seat pledged by its answer to an offer it can still honour', () => {
    const settled = withBuilding(makeMainPhase(0), 1, BRICK_WHEAT_CORNER);
    const held = withHand(withHand(settled, 0, { wool: 1 }), 1, { ore: 2 });
    const estimateAfter = (answer: TradeAnswer, seat = 1, receive: HandCardCounts = { ore: 1 }) => {
      const offer: TradeOffer = {
        id: 4,
        from: 0,
        give: { wool: 1 },
        receive,
        recipients: [1, 2],
        answers: [{ seat, answer }],
        expiresAt: null,
      };
      return estimateHand(viewOf({ ...held, trades: [offer] }, 0), 1);
    };
    expect(estimateAfter({ kind: 'accept' })).toEqual({ ore: 1, wheat: 1 });
    expect(estimateAfter({ kind: 'counter', give: { ore: 2 }, receive: { wool: 1 } })).toEqual({
      ore: 2,
    });
    expect(estimateAfter({ kind: 'refuse' })).toEqual({ wheat: 1, brick: 1 });
    expect(estimateAfter({ kind: 'accept' }, 2)).toEqual({ wheat: 1, brick: 1 });
    expect(estimateAfter({ kind: 'accept' }, 1, { ore: 3 })).toEqual({ wheat: 1, brick: 1 });
  });

  it('leaves out of a pledge what another seat answered to the same offer', () => {
    const settled = withBuilding(makeMainPhase(0), 1, BRICK_WHEAT_CORNER);
    const own = withHand(withHand(settled, 0, { wool: 1 }), 1, { ore: 2 });
    const held = withHand(own, 2, { wood: 2, ore: 3 });
    const estimateBeside = (receive: HandCardCounts, answerOfOther: TradeAnswer) => {
      const offer: TradeOffer = {
        id: 4,
        from: 0,
        give: { wool: 1 },
        receive,
        recipients: [1, 2],
        answers: [
          { seat: 1, answer: { kind: 'accept' } },
          { seat: 2, answer: answerOfOther },
        ],
        expiresAt: null,
      };
      return estimateHand(viewOf({ ...held, trades: [offer] }, 0), 1);
    };
    const counter = { kind: 'counter', give: { wood: 2 }, receive: { wool: 1 } } as const;
    expect(estimateBeside({ ore: 1 }, counter)).toEqual({ ore: 1, wheat: 1 });
    expect(estimateBeside({ ore: 3 }, { kind: 'accept' })).toEqual({ wheat: 1, brick: 1 });
  });
});

describe('measureChanceToHold', () => {
  it('grows with the cards held and the share of the resource produced', () => {
    const settled = withBuilding(makeMainPhase(0), 1, BRICK_WHEAT_CORNER);
    const two = viewOf(withHand(settled, 1, { ore: 2 }), 0);
    expect(measureChanceToHold(two, 1, 'wheat')).toBeCloseTo(1 - (4 / 13) ** 2);
    expect(measureChanceToHold(two, 1, 'ore')).toBe(0);
    expect(measureChanceToHold(viewOf(withHand(settled, 1, {}), 0), 1, 'wheat')).toBe(0);
  });

  it('reads an even share for a seat that produces nothing', () => {
    const view = viewOf(withHand(makeMainPhase(0), 1, { ore: 1 }), 0);
    expect(measureChanceToHold(view, 1, 'wool')).toBeCloseTo(1 / 5);
  });
});

describe('estimateDevelopmentDeck', () => {
  it('removes its own cards and the knights played from the cards of the deck', () => {
    const fresh = viewOf(makeMainPhase(0), 0);
    expect(estimateDevelopmentDeck(fresh)).toEqual({
      knight: 14,
      'road-building': 2,
      'year-of-plenty': 2,
      monopoly: 2,
      'victory-point': 5,
    });
    const known = changeSeat(
      withDevelopmentCards(makeMainPhase(0), 0, { 'victory-point': 5, monopoly: 1 }),
      1,
      { playedKnights: 13 },
    );
    const view = {
      ...viewOf(known, 0),
      deckCounts: { ...viewOf(known, 0).deckCounts, developmentCards: 6 },
    };
    expect(estimateDevelopmentDeck(view)).toEqual({
      knight: 1,
      'road-building': 2,
      'year-of-plenty': 2,
      monopoly: 1,
      'victory-point': 0,
    });
  });
});
