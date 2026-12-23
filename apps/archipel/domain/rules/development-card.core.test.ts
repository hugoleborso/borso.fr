import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { reduceRecord } from '../reduce.core';
import {
  countDevelopmentCards,
  countPlayableCards,
  DEVELOPMENT_DECKS,
} from './development-card.core';
import {
  act,
  changeSeat,
  makeMainPhase,
  makeRecord,
  refusalOf,
  withDevelopmentCards,
  withHand,
} from './game-fixture.test-utils';

const CARD_COST = { wool: 1, wheat: 1, ore: 1 };

function holding(
  cards: Parameters<typeof withDevelopmentCards>[2],
  phase: 'roll' | 'main' = 'main',
): GameState {
  const main = withDevelopmentCards(makeMainPhase(0), 0, cards);
  return phase === 'main'
    ? main
    : { ...main, phase, turn: { seat: 0, number: 1, hasRolled: false, buildWindow: null } };
}

// @FollowsBlueprint test-pure-unit
describe('the development deck', () => {
  it('holds 25 cards on the base map and 34 on the large one', () => {
    expect([
      countDevelopmentCards(DEVELOPMENT_DECKS.base),
      countDevelopmentCards(DEVELOPMENT_DECKS.large),
    ]).toEqual([25, 34]);
    expect(DEVELOPMENT_DECKS.base).toEqual({
      knight: 14,
      'road-building': 2,
      'year-of-plenty': 2,
      monopoly: 2,
      'victory-point': 5,
    });
    expect(DEVELOPMENT_DECKS.large).toEqual({
      knight: 20,
      'road-building': 3,
      'year-of-plenty': 3,
      monopoly: 3,
      'victory-point': 5,
    });
  });
});

describe('buying a development card', () => {
  it('pays and takes the card the server drew, marked as bought this turn', () => {
    const bought = act(
      withHand(makeMainPhase(0), 0, CARD_COST),
      0,
      { type: 'buy-development-card' },
      { developmentCard: 'monopoly' },
    );
    expect([
      bought.seats[0]?.developmentCards,
      bought.seats[0]?.thisTurn.developmentCardsBought,
      bought.seats[0]?.hand,
      bought.decks.developmentCards.monopoly,
    ]).toEqual([{ monopoly: 1 }, { monopoly: 1 }, {}, 1]);
  });

  it('refuses an empty deck and an empty hand', () => {
    const ready = withHand(makeMainPhase(0), 0, CARD_COST);
    expect(
      refusalOf({ ...ready, decks: { ...ready.decks, developmentCards: {} } }, 0, {
        type: 'buy-development-card',
      }),
    ).toBe('deck-empty');
    expect(
      refusalOf(withHand(ready, 0, { wool: 1, wheat: 1 }), 0, { type: 'buy-development-card' }),
    ).toBe('insufficient-resources');
  });

  it('cannot apply a draw the deck no longer holds', () => {
    const ready = withHand(makeMainPhase(0), 0, CARD_COST);
    const drained = { ...ready, decks: { ...ready.decks, developmentCards: { knight: 1 } } };
    expect(() =>
      reduceRecord(
        drained,
        makeRecord(
          drained,
          { kind: 'seat', seat: 0 },
          { type: 'buy-development-card' },
          { developmentCard: 'monopoly' },
        ),
      ),
    ).toThrow(new IllegalStateError('Record 1 draws a monopoly the deck lacks'));
  });
});

describe('playing a development card', () => {
  it('refuses a card bought this turn, a second card and a card not held', () => {
    const fresh = changeSeat(holding({ knight: 1 }), 0, {
      thisTurn: {
        hasPlayedDevelopmentCard: false,
        developmentCardsBought: { knight: 1 },
        hasMovedShip: false,
        shipsPlaced: [],
      },
    });
    expect(countPlayableCards(fresh, 0, 'knight')).toBe(0);
    expect(refusalOf(fresh, 0, { type: 'play-development-card', card: { kind: 'knight' } })).toBe(
      'card-not-playable',
    );
    const played = act(holding({ monopoly: 1, knight: 1 }), 0, {
      type: 'play-development-card',
      card: { kind: 'monopoly', resource: 'ore' },
    });
    expect(refusalOf(played, 0, { type: 'play-development-card', card: { kind: 'knight' } })).toBe(
      'card-not-playable',
    );
    expect(
      refusalOf(holding({}), 0, { type: 'play-development-card', card: { kind: 'road-building' } }),
    ).toBe('card-not-playable');
    expect(
      refusalOf(holding({ knight: 1 }), 1, {
        type: 'play-development-card',
        card: { kind: 'knight' },
      }),
    ).toBe('not-your-turn');
  });

  it('plays a knight before the roll, moves the blocker, then waits for the roll again', () => {
    const knighted = act(holding({ knight: 2 }, 'roll'), 0, {
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
    expect([
      knighted.phase,
      knighted.pending,
      knighted.seats[0]?.playedKnights,
      knighted.seats[0]?.developmentCards,
    ]).toEqual([
      'awaiting-decisions',
      [{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }],
      1,
      { knight: 1 },
    ]);
    const moved = act(knighted, 0, { type: 'move-blocker', blocker: 'blocker', tile: 5 });
    expect(moved.phase).toBe('roll');
  });

  it('gives the largest army with the third knight', () => {
    const veteran = changeSeat(holding({ knight: 1 }), 0, { playedKnights: 2 });
    const knighted = act(veteran, 0, { type: 'play-development-card', card: { kind: 'knight' } });
    expect(knighted.awards.largestArmy).toBe(0);
  });

  it('gives two free roads, or fewer when the supply runs short', () => {
    const roads = act(holding({ 'road-building': 1 }), 0, {
      type: 'play-development-card',
      card: { kind: 'road-building' },
    });
    expect([roads.seats[0]?.freeRoads, roads.seats[0]?.developmentCards]).toEqual([2, {}]);
    const short = changeSeat(holding({ 'road-building': 1 }), 0, {
      supply: { settlements: 5, cities: 4, roads: 1, ships: 0 },
    });
    expect(
      act(short, 0, { type: 'play-development-card', card: { kind: 'road-building' } }).seats[0]
        ?.freeRoads,
    ).toBe(1);
  });

  it('takes two resources of choice from the bank, the same twice if wanted', () => {
    const plenty = act(holding({ 'year-of-plenty': 1 }), 0, {
      type: 'play-development-card',
      card: { kind: 'year-of-plenty', resources: ['ore', 'ore'] },
    });
    expect([plenty.seats[0]?.hand, plenty.bank.ore]).toEqual([{ ore: 2 }, 17]);
    const mixed = act(holding({ 'year-of-plenty': 1 }), 0, {
      type: 'play-development-card',
      card: { kind: 'year-of-plenty', resources: ['wood', 'ore'] },
    });
    expect(mixed.seats[0]?.hand).toEqual({ wood: 1, ore: 1 });
  });

  it('refuses a year of plenty the bank cannot pay', () => {
    const ready = holding({ 'year-of-plenty': 1 });
    const short = { ...ready, bank: { ...ready.bank, ore: 1 } };
    expect(
      refusalOf(short, 0, {
        type: 'play-development-card',
        card: { kind: 'year-of-plenty', resources: ['ore', 'ore'] },
      }),
    ).toBe('bank-empty');
    expect(
      refusalOf(short, 0, {
        type: 'play-development-card',
        card: { kind: 'year-of-plenty', resources: ['ore', 'wood'] },
      }),
    ).toBeNull();
  });

  it('takes every card of one resource from every other seat on a monopoly', () => {
    const rich = withHand(
      withHand(withHand(holding({ monopoly: 1 }), 0, { ore: 1 }), 1, { ore: 3, wood: 1 }),
      3,
      { ore: 2 },
    );
    const taken = act(rich, 0, {
      type: 'play-development-card',
      card: { kind: 'monopoly', resource: 'ore' },
    });
    expect(taken.seats.map((current) => current.hand)).toEqual([{ ore: 6 }, { wood: 1 }, {}, {}]);
  });

  it('never plays a victory point card, which stays hidden in the hand', () => {
    expect(countPlayableCards(holding({ 'victory-point': 2 }), 0, 'victory-point')).toBe(2);
  });
});
