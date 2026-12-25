import { describe, expect, it } from 'vitest';
import type { GameState, TradeOffer } from '../game-state.types';
import { withImprovement } from '../cities/cities-fixture.test-utils';
import { IllegalStateError } from '../illegal-state.core';
import {
  act,
  changeSeat,
  happen,
  makeMainPhase,
  MOMENT,
  refusalOf,
  withBuilding,
  withHand,
} from './game-fixture.test-utils';
import { makeRushGame } from '../rush/rush-fixture.test-utils';
import { addSeconds, TAKEOVER_BOT_PROFILE } from './deadline.core';
import {
  BOT_OFFER_SECONDS,
  isSameExchange,
  isWellFormedTrade,
  requireAgreedTerms,
  requireOffer,
  selectAgreedTerms,
} from './trade.core';
import { TRADE_HOUSE_LEVEL } from './trade-rate.core';

const WOOD_PORT_CORNER = 3;

function withOffer(state: GameState, answers: TradeOffer['answers'] = []): GameState {
  const offer: TradeOffer = {
    id: 9,
    from: 0,
    give: { wood: 2 },
    receive: { ore: 1 },
    recipients: [1, 2],
    answers,
    expiresAt: null,
  };
  return { ...state, trades: [offer] };
}

function readyToTrade(): GameState {
  return withHand(withHand(withHand(makeMainPhase(0), 0, { wood: 3 }), 1, { ore: 2, wool: 1 }), 2, {
    brick: 1,
  });
}

function readOfferExpiry(state: GameState, recipients: readonly number[]): string | null {
  const offered = act(state, 0, {
    type: 'offer-trade',
    give: { wood: 2 },
    receive: { ore: 1 },
    recipients,
  });
  return requireOffer(offered, offered.revision).expiresAt;
}

// @FollowsBlueprint test-pure-unit
describe('isWellFormedTrade', () => {
  it('needs whole resource cards on both sides and none on both', () => {
    const classic = makeMainPhase(0);
    expect(isWellFormedTrade(classic, { give: { wood: 1 }, receive: { ore: 1 } })).toBe(true);
    expect(
      [
        { give: {}, receive: { ore: 1 } },
        { give: { wood: 1 }, receive: {} },
        { give: { wood: 1 }, receive: { wood: 1 } },
        { give: { wood: -1 }, receive: { ore: 1 } },
        { give: { wood: 1 }, receive: { ore: 0.5 } },
        { give: { coin: 1 }, receive: { ore: 1 } },
        { give: { wood: 1 }, receive: { paper: 1 } },
      ].map((terms) => isWellFormedTrade(classic, terms)),
    ).toEqual([false, false, false, false, false, false, false]);
  });

  it('takes commodities on either side once the city expansion is on', () => {
    const cities = makeMainPhase(0, { expansions: ['cities'] });
    expect(
      [
        { give: { coin: 1 }, receive: { ore: 1 } },
        { give: { wood: 1 }, receive: { paper: 1 } },
        { give: { cloth: 1 }, receive: { cloth: 1 } },
      ].map((terms) => isWellFormedTrade(cities, terms)),
    ).toEqual([true, true, false]);
  });
});

describe('trading with the bank', () => {
  it('gives four of one resource for one of another without a port', () => {
    const traded = act(withHand(makeMainPhase(0), 0, { wood: 5 }), 0, {
      type: 'trade-with-bank',
      give: { wood: 4 },
      receive: { ore: 1 },
    });
    expect([traded.seats[0]?.hand, traded.bank.wood, traded.bank.ore]).toEqual([
      { wood: 1, ore: 1 },
      23,
      18,
    ]);
  });

  it('takes several cards when the rate is met several times, at port rates', () => {
    const port = withHand(withBuilding(makeMainPhase(0), 0, WOOD_PORT_CORNER), 0, {
      wood: 4,
      brick: 4,
    });
    const traded = act(port, 0, {
      type: 'trade-with-bank',
      give: { wood: 4, brick: 4 },
      receive: { ore: 2, wool: 1 },
    });
    expect(traded.seats[0]?.hand).toEqual({ ore: 2, wool: 1 });
  });

  it('refuses a rate not met, an uneven count, a malformed trade, cards not held and an empty bank', () => {
    const ready = withHand(makeMainPhase(0), 0, { wood: 6 });
    expect(
      refusalOf(ready, 0, { type: 'trade-with-bank', give: { wood: 3 }, receive: { ore: 1 } }),
    ).toBe('rate-not-met');
    expect(
      refusalOf(ready, 0, { type: 'trade-with-bank', give: { wood: 6 }, receive: { ore: 1 } }),
    ).toBe('rate-not-met');
    expect(
      refusalOf(ready, 0, { type: 'trade-with-bank', give: { wood: 4 }, receive: { ore: 2 } }),
    ).toBe('rate-not-met');
    expect(
      refusalOf(ready, 0, { type: 'trade-with-bank', give: { wood: 4 }, receive: { wood: 1 } }),
    ).toBe('invalid-trade');
    expect(
      refusalOf(withHand(ready, 0, { wood: 5, brick: 3 }), 0, {
        type: 'trade-with-bank',
        give: { wood: 5, brick: 3 },
        receive: { ore: 2 },
      }),
    ).toBe('rate-not-met');
    expect(
      refusalOf(ready, 0, { type: 'trade-with-bank', give: { wood: 8 }, receive: { ore: 2 } }),
    ).toBe('insufficient-resources');
    const emptyBank = { ...ready, bank: { ...ready.bank, ore: 0 } };
    expect(
      refusalOf(emptyBank, 0, { type: 'trade-with-bank', give: { wood: 4 }, receive: { ore: 1 } }),
    ).toBe('bank-empty');
    expect(
      refusalOf(ready, 1, { type: 'trade-with-bank', give: { wood: 4 }, receive: { ore: 1 } }),
    ).toBe('not-your-turn');
  });
});

describe('trading commodities', () => {
  it('trades commodities with the bank at the base rate, and two for one from the third trade level', () => {
    const holding = withHand(makeMainPhase(0, { expansions: ['cities'] }), 0, {
      coin: 4,
      cloth: 2,
    });
    const bought = act(holding, 0, {
      type: 'trade-with-bank',
      give: { coin: 4 },
      receive: { paper: 1 },
    });
    expect([bought.seats[0]?.hand, bought.bank.coin, bought.bank.paper]).toEqual([
      { cloth: 2, paper: 1 },
      16,
      11,
    ]);
    const cheap = { type: 'trade-with-bank', give: { cloth: 2 }, receive: { wood: 1 } } as const;
    expect(refusalOf(holding, 0, cheap)).toBe('rate-not-met');
    const house = withImprovement(holding, 0, 'trade', TRADE_HOUSE_LEVEL);
    expect(act(house, 0, cheap).seats[0]?.hand).toEqual({ coin: 4, wood: 1 });
  });

  it('trades commodities between seats once the city expansion is on, and refuses them without it', () => {
    const cities = withHand(
      withHand(makeMainPhase(0, { expansions: ['cities'] }), 0, { coin: 1 }),
      1,
      { ore: 1 },
    );
    const offer = {
      type: 'offer-trade',
      give: { coin: 1 },
      receive: { ore: 1 },
      recipients: [1],
    } as const;
    const offered = act(cities, 0, offer);
    const accepted = act(offered, 1, {
      type: 'answer-trade',
      offer: 1,
      answer: { kind: 'accept' },
    });
    const traded = act(accepted, 0, { type: 'confirm-trade', offer: 1, partner: 1 });
    expect([traded.seats[0]?.hand, traded.seats[1]?.hand]).toEqual([{ ore: 1 }, { coin: 1 }]);
    const classic = withHand(makeMainPhase(0), 0, { coin: 1 });
    expect(refusalOf(classic, 0, offer)).toBe('invalid-trade');
  });
});

describe('offering a trade', () => {
  it('opens an offer named by its record revision', () => {
    const offered = act(readyToTrade(), 0, {
      type: 'offer-trade',
      give: { wood: 2 },
      receive: { ore: 1 },
      recipients: [1, 2],
    });
    expect(offered.trades).toEqual([
      {
        id: 1,
        from: 0,
        give: { wood: 2 },
        receive: { ore: 1 },
        recipients: [1, 2],
        answers: [],
        expiresAt: null,
      },
    ]);
  });

  it('closes by itself an offer a bot makes to a player on its turn, and no other offer', () => {
    const bot = { controller: { kind: 'bot', profile: TAKEOVER_BOT_PROFILE } } as const;
    const askedByBot = changeSeat(changeSeat(readyToTrade(), 0, bot), 2, bot);
    expect(readOfferExpiry(askedByBot, [1, 2])).toBe(addSeconds(MOMENT, BOT_OFFER_SECONDS));
    expect(readOfferExpiry(askedByBot, [2])).toBeNull();
    expect(readOfferExpiry(changeSeat(readyToTrade(), 1, bot), [1, 2])).toBeNull();
    const rush = changeSeat(withHand(makeRushGame(), 0, { wood: 3 }), 0, bot);
    expect(readOfferExpiry(rush, [1, 2])).toBeNull();
  });

  it('refuses an offer to nobody, to oneself, to a seat twice or to a seat the table lacks', () => {
    const ready = readyToTrade();
    const offer = (recipients: readonly number[]): unknown =>
      refusalOf(ready, 0, {
        type: 'offer-trade',
        give: { wood: 2 },
        receive: { ore: 1 },
        recipients,
      });
    expect([offer([]), offer([0]), offer([1, 1]), offer([4]), offer([-1]), offer([1, 4])]).toEqual([
      'invalid-trade',
      'invalid-trade',
      'invalid-trade',
      'invalid-trade',
      'invalid-trade',
      'invalid-trade',
    ]);
    expect(
      refusalOf(ready, 0, { type: 'offer-trade', give: {}, receive: { ore: 1 }, recipients: [1] }),
    ).toBe('invalid-trade');
    expect(
      refusalOf(ready, 0, {
        type: 'offer-trade',
        give: { wood: 4 },
        receive: { ore: 1 },
        recipients: [1],
      }),
    ).toBe('insufficient-resources');
    expect(
      refusalOf(ready, 1, {
        type: 'offer-trade',
        give: { ore: 1 },
        receive: { wood: 1 },
        recipients: [0],
      }),
    ).toBe('not-your-turn');
  });
});

describe('answering an offer', () => {
  it('records the answer of a recipient, replacing an earlier one', () => {
    const refused = act(withOffer(readyToTrade()), 1, {
      type: 'answer-trade',
      offer: 9,
      answer: { kind: 'refuse' },
    });
    const accepted = act(refused, 1, {
      type: 'answer-trade',
      offer: 9,
      answer: { kind: 'accept' },
    });
    expect(accepted.trades[0]?.answers).toEqual([{ seat: 1, answer: { kind: 'accept' } }]);
    const both = act(accepted, 2, {
      type: 'answer-trade',
      offer: 9,
      answer: { kind: 'counter', give: { brick: 1 }, receive: { wood: 1 } },
    });
    expect(both.trades[0]?.answers).toHaveLength(2);
  });

  it('refuses a closed offer, a seat not asked, an accept without the cards and a bad counter', () => {
    const open = withOffer(readyToTrade());
    expect(refusalOf(open, 1, { type: 'answer-trade', offer: 8, answer: { kind: 'accept' } })).toBe(
      'trade-closed',
    );
    expect(refusalOf(open, 3, { type: 'answer-trade', offer: 9, answer: { kind: 'accept' } })).toBe(
      'not-a-recipient',
    );
    expect(refusalOf(open, 2, { type: 'answer-trade', offer: 9, answer: { kind: 'accept' } })).toBe(
      'insufficient-resources',
    );
    expect(
      refusalOf(open, 2, {
        type: 'answer-trade',
        offer: 9,
        answer: { kind: 'counter', give: { brick: 2 }, receive: { wood: 1 } },
      }),
    ).toBe('insufficient-resources');
    expect(
      refusalOf(open, 2, {
        type: 'answer-trade',
        offer: 9,
        answer: { kind: 'counter', give: { brick: 1 }, receive: { brick: 1 } },
      }),
    ).toBe('invalid-trade');
    expect(
      refusalOf({ ...open, phase: 'roll' }, 1, {
        type: 'answer-trade',
        offer: 9,
        answer: { kind: 'accept' },
      }),
    ).toBe('wrong-phase');
  });
});

describe('confirming a trade', () => {
  it('swaps the offered cards with a partner who accepted and closes the offer', () => {
    const accepted = withOffer(readyToTrade(), [{ seat: 1, answer: { kind: 'accept' } }]);
    const traded = act(accepted, 0, { type: 'confirm-trade', offer: 9, partner: 1 });
    expect([traded.seats[0]?.hand, traded.seats[1]?.hand, traded.trades]).toEqual([
      { wood: 1, ore: 1 },
      { ore: 1, wool: 1, wood: 2 },
      [],
    ]);
  });

  it('swaps the counter terms with a partner who countered', () => {
    const countered = withOffer(readyToTrade(), [
      { seat: 2, answer: { kind: 'counter', give: { brick: 1 }, receive: { wood: 3 } } },
    ]);
    const traded = act(countered, 0, { type: 'confirm-trade', offer: 9, partner: 2 });
    expect([traded.seats[0]?.hand, traded.seats[2]?.hand]).toEqual([{ brick: 1 }, { wood: 3 }]);
  });

  it('refuses a closed offer, a seat that did not make it, a partner who did not agree and missing cards', () => {
    const answered = withOffer(readyToTrade(), [
      { seat: 1, answer: { kind: 'accept' } },
      { seat: 2, answer: { kind: 'refuse' } },
    ]);
    expect(refusalOf(answered, 0, { type: 'confirm-trade', offer: 8, partner: 1 })).toBe(
      'trade-closed',
    );
    expect(refusalOf(answered, 1, { type: 'confirm-trade', offer: 9, partner: 1 })).toBe(
      'seat-not-yours',
    );
    expect(refusalOf(answered, 0, { type: 'confirm-trade', offer: 9, partner: 2 })).toBe(
      'partner-has-not-accepted',
    );
    expect(refusalOf(answered, 0, { type: 'confirm-trade', offer: 9, partner: 3 })).toBe(
      'partner-has-not-accepted',
    );
    expect(
      refusalOf(withHand(answered, 1, {}), 0, { type: 'confirm-trade', offer: 9, partner: 1 }),
    ).toBe('insufficient-resources');
    expect(
      refusalOf(withHand(answered, 0, { wood: 1 }), 0, {
        type: 'confirm-trade',
        offer: 9,
        partner: 1,
      }),
    ).toBe('insufficient-resources');
  });
});

describe('closing an offer', () => {
  it('lets its maker withdraw it and nobody else', () => {
    const open = withOffer(readyToTrade());
    expect(act(open, 0, { type: 'withdraw-trade', offer: 9 }).trades).toEqual([]);
    expect(refusalOf(open, 1, { type: 'withdraw-trade', offer: 9 })).toBe('seat-not-yours');
    expect(refusalOf(open, 0, { type: 'withdraw-trade', offer: 8 })).toBe('trade-closed');
  });

  it('expires when the server says so', () => {
    const open = withOffer(readyToTrade());
    expect(happen(open, { type: 'offer-expired', offer: 9 }).trades).toEqual([]);
    expect(() => happen(open, { type: 'offer-expired', offer: 8 })).toThrow('trade-closed');
  });
});

describe('several open offers', () => {
  it('answer and close each offer alone', () => {
    const open = withOffer(readyToTrade());
    const other: TradeOffer = { ...requireOffer(open, 9), id: 10, recipients: [3] };
    const both = { ...open, trades: [...open.trades, other] };
    const answered = act(both, 1, { type: 'answer-trade', offer: 9, answer: { kind: 'refuse' } });
    expect(answered.trades[1]).toEqual(other);
    expect(act(both, 0, { type: 'withdraw-trade', offer: 9 }).trades).toEqual([other]);
  });
});

describe('reading an offer', () => {
  it('requires an open offer and the terms a partner agreed to', () => {
    const open = withOffer(readyToTrade(), [{ seat: 2, answer: { kind: 'refuse' } }]);
    expect(requireOffer(open, 9).id).toBe(9);
    expect(() => requireOffer(open, 8)).toThrow(new IllegalStateError('No open offer 8'));
    const offer = requireOffer(open, 9);
    expect(selectAgreedTerms(offer, 2)).toBeNull();
    expect(() => requireAgreedTerms(offer, 2)).toThrow(
      new IllegalStateError('Seat 2 agreed to no terms of offer 9'),
    );
  });
});

function answerWith(state: GameState, answer: 'accept' | 'refuse', seat = 1): GameState {
  return act(state, seat, { type: 'answer-trade', offer: 9, answer: { kind: answer } });
}

describe('declined terms', () => {
  const DECLINED = { seat: 1, give: { wood: 2 }, receive: { ore: 1 }, turn: 1 };

  it('keeps what a player declined with the turn, once per exchange, and forgets it once they accept', () => {
    const declined = answerWith(withOffer(readyToTrade()), 'refuse');
    expect(declined.declinedTerms).toEqual([DECLINED]);
    expect(answerWith(declined, 'refuse').declinedTerms).toEqual([DECLINED]);
    expect(answerWith(declined, 'refuse', 2).declinedTerms).toEqual([
      DECLINED,
      { ...DECLINED, seat: 2 },
    ]);
    expect(answerWith(declined, 'accept').declinedTerms).toEqual([]);
    const other = { ...DECLINED, receive: { wool: 1 } };
    expect(
      answerWith({ ...withOffer(readyToTrade()), declinedTerms: [other] }, 'accept').declinedTerms,
    ).toEqual([other]);
  });

  it('keeps nothing a bot declined, nor a player who accepts', () => {
    const bot = changeSeat(withOffer(readyToTrade()), 1, {
      controller: { kind: 'bot', profile: TAKEOVER_BOT_PROFILE },
    });
    expect(answerWith(bot, 'refuse').declinedTerms).toEqual([]);
    expect(answerWith(withOffer(readyToTrade()), 'accept').declinedTerms).toEqual([]);
  });

  it('reads an exchange by its cards on each side, whatever their count', () => {
    const swap = { give: { wood: 1 }, receive: { ore: 1 } };
    expect(isSameExchange(swap, { give: { wood: 3, ore: 0 }, receive: { ore: 2 } })).toBe(true);
    expect(isSameExchange(swap, { give: { wool: 1 }, receive: { ore: 1 } })).toBe(false);
    expect(isSameExchange(swap, { give: { wood: 1 }, receive: { ore: 1, wheat: 1 } })).toBe(false);
  });
});
