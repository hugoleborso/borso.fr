import { describe, expect, it } from 'vitest';
import type { HandCardCounts } from '@domain/board/board.types';
import { BOT_STYLES } from '@domain/game-settings.types';
import type { GameState, TradeAnswerEntry, TradeOffer } from '@domain/game-state.types';
import { makeMainPhase, withBuilding, withHand } from '@domain/rules/game-fixture.test-utils';
import { makeRushGame } from '@domain/rush/rush-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import {
  answerByCount,
  answerByValue,
  canPartnerWinAfter,
  DECLINED_TERMS_MEMORY_ROUNDS,
  proposeOneOffer,
  selectListedAnswer,
  settleOwnOffers,
} from './bot-trade.core';

function makeOffer(change: Partial<TradeOffer> = {}): TradeOffer {
  return {
    id: 7,
    from: 0,
    give: { ore: 1 },
    receive: { wood: 1 },
    recipients: [1, 2],
    answers: [],
    expiresAt: null,
    ...change,
  };
}

function withOffers(state: GameState, ...trades: TradeOffer[]): GameState {
  return { ...state, trades };
}

function justRolled(state: GameState): GameState {
  return {
    ...state,
    revision: 9,
    diceHistory: [{ revision: 9, dice: [2, 3], eventDie: null, roller: 0 }],
  };
}

function offerFor(hand: Partial<Record<'wheat' | 'brick', number>>) {
  return proposeOneOffer(viewOf(justRolled(withHand(makeMainPhase(0), 0, { ore: 2, ...hand })), 0));
}

const ACCEPT: TradeAnswerEntry['answer'] = { kind: 'accept' };
const REFUSE: TradeAnswerEntry['answer'] = { kind: 'refuse' };

function settleByValue(state: GameState) {
  const view = viewOf(state, 0);
  return settleOwnOffers(view, (terms) => answerByValue(view, terms, 'merchant'));
}

function answerInEveryStyle(held: HandCardCounts, given: number) {
  const view = viewOf(withHand(makeMainPhase(0), 1, held), 1);
  const offer = makeOffer({ give: { ore: given } });
  return BOT_STYLES.map((style) => answerByValue(view, offer, style));
}

// @FollowsBlueprint test-pure-unit
describe('selectListedAnswer', () => {
  it('returns the listed answer, falls back to a refusal, and to nothing outside a trade', () => {
    const offer = makeOffer();
    const holding = withOffers(withHand(makeMainPhase(0), 1, { wood: 1 }), offer);
    expect(selectListedAnswer(viewOf(holding, 1), offer, 'accept')).toEqual({
      type: 'answer-trade',
      offer: 7,
      answer: { kind: 'accept' },
    });
    const empty = withOffers(makeMainPhase(0), offer);
    expect(selectListedAnswer(viewOf(empty, 1), offer, 'accept')).toEqual({
      type: 'answer-trade',
      offer: 7,
      answer: { kind: 'refuse' },
    });
    const paused: GameState = { ...empty, phase: 'awaiting-decisions' };
    expect(selectListedAnswer(viewOf(paused, 1), offer, 'accept')).toBeNull();
    const other = withOffers(empty, makeOffer({ id: 8 }), offer);
    expect(selectListedAnswer(viewOf(other, 1), offer, 'refuse')).toEqual({
      type: 'answer-trade',
      offer: 7,
      answer: { kind: 'refuse' },
    });
    expect(selectListedAnswer(viewOf(other, 1), offer, 'accept')).toEqual({
      type: 'answer-trade',
      offer: 7,
      answer: { kind: 'refuse' },
    });
  });
});

describe('canPartnerWinAfter', () => {
  it('counts the cards the partner holds once the trade is made', () => {
    const table = withBuilding(makeMainPhase(0, { pointTarget: 2 }), 2, 12);
    const canWin = (held: number, given: number, received: number): boolean =>
      canPartnerWinAfter(viewOf(withHand(table, 2, { wood: held }), 0), 2, {
        give: { wood: given },
        receive: { ore: received },
      });
    expect([canWin(2, 1, 1), canWin(2, 1, 2)]).toEqual([false, true]);
    expect([canWin(4, 3, 1), canWin(4, 2, 1)]).toEqual([false, true]);
  });
});

describe('answerByCount', () => {
  it('accepts when it gets at least as many cards as it gives', () => {
    expect(answerByCount(makeOffer())).toBe('accept');
    expect(answerByCount(makeOffer({ give: { ore: 2 } }))).toBe('accept');
    expect(answerByCount(makeOffer({ receive: { wood: 2 } }))).toBe('refuse');
  });
});

describe('answerByValue', () => {
  it('accepts a trade that completes its city and refuses one that breaks it', () => {
    const ready = withBuilding(withHand(makeMainPhase(0), 1, { wheat: 2, ore: 2, wood: 2 }), 1, 30);
    expect(answerByValue(viewOf(ready, 1), makeOffer(), 'merchant')).toBe('accept');
    const breaking = makeOffer({ give: { wood: 1 }, receive: { ore: 1 } });
    expect(answerByValue(viewOf(ready, 1), breaking, 'merchant')).toBe('refuse');
  });

  it('asks the cautious style for a bigger gain than the merchant', () => {
    const hand = withHand(makeMainPhase(0), 1, { wool: 1, wheat: 1, wood: 2 });
    const swap = makeOffer({ give: { ore: 1 }, receive: { wood: 1 } });
    expect(answerByValue(viewOf(hand, 1), swap, 'merchant')).toBe('accept');
    expect(answerByValue(viewOf(hand, 1), swap, 'cautious')).toBe('refuse');
  });

  it('sees the worth of extra cards that complete no purchase, even past the fourth of a kind', () => {
    expect(answerInEveryStyle({ wood: 1 }, 1)).toEqual(['refuse', 'refuse', 'refuse']);
    expect(answerInEveryStyle({ wood: 1 }, 2)).toEqual(['accept', 'accept', 'refuse']);
    expect(answerInEveryStyle({ wood: 1 }, 3)).toEqual(['accept', 'accept', 'accept']);
    expect(answerInEveryStyle({ wood: 1, ore: 4 }, 3)).toEqual(['accept', 'accept', 'refuse']);
  });

  it('gives no extra card away for nothing, even with a hand over the limit', () => {
    const crowded = viewOf(withHand(makeMainPhase(0), 1, { wood: 4, brick: 4 }), 1);
    const greedy = makeOffer({ give: { ore: 1 }, receive: { wood: 2 } });
    expect(answerByValue(crowded, greedy, 'merchant')).toBe('refuse');
  });
});

describe('settleOwnOffers', () => {
  it('confirms with a partner who accepted', () => {
    const offer = makeOffer({ answers: [{ seat: 2, answer: ACCEPT }] });
    const state = withHand(withHand(withOffers(makeMainPhase(0), offer), 0, { ore: 1 }), 2, {
      wood: 1,
    });
    expect(settleByValue(state)).toEqual({
      type: 'confirm-trade',
      offer: 7,
      partner: 2,
    });
  });

  it('withdraws an offer everyone refused and waits on one still open', () => {
    const refused = makeOffer({
      answers: [
        { seat: 1, answer: REFUSE },
        { seat: 2, answer: REFUSE },
      ],
    });
    expect(settleByValue(withOffers(makeMainPhase(0), refused))).toEqual({
      type: 'withdraw-trade',
      offer: 7,
    });
    const open = makeOffer({ answers: [{ seat: 1, answer: REFUSE }] });
    expect(settleByValue(withOffers(makeMainPhase(0), open))).toBeNull();
    const foreign = makeOffer({
      from: 1,
      recipients: [0],
      answers: [{ seat: 0, answer: ACCEPT }],
    });
    expect(settleByValue(withOffers(makeMainPhase(1), foreign))).toBeNull();
  });
});

function counteredBy(partner: number, answer: TradeAnswerEntry['answer']): GameState {
  const offer = makeOffer({ recipients: [partner], answers: [{ seat: partner, answer }] });
  const table = withBuilding(withOffers(makeMainPhase(0), offer), 0, 30);
  return withHand(withHand(table, 0, { wheat: 2, ore: 3, wood: 1 }), partner, { ore: 1, wool: 1 });
}

describe('settleOwnOffers with a counter-offer', () => {
  it('confirms a counter-offer that raises its position', () => {
    const short = withHand(
      counteredBy(1, { kind: 'counter', give: { ore: 1 }, receive: { wood: 1 } }),
      0,
      { wheat: 2, ore: 2, wood: 1 },
    );
    expect(settleByValue(short)).toEqual({
      type: 'confirm-trade',
      offer: 7,
      partner: 1,
    });
  });

  it('withdraws rather than confirm a counter-offer that breaks its city', () => {
    const greedy = counteredBy(1, { kind: 'counter', give: { wool: 1 }, receive: { ore: 3 } });
    expect(settleByValue(greedy)).toEqual({
      type: 'withdraw-trade',
      offer: 7,
    });
  });

  it('confirms with the partner who accepted when another one countered badly', () => {
    const offer = makeOffer({
      answers: [
        { seat: 1, answer: { kind: 'counter', give: { wool: 1 }, receive: { ore: 3 } } },
        { seat: 2, answer: ACCEPT },
      ],
    });
    const table = withBuilding(withOffers(makeMainPhase(0), offer), 0, 30);
    const held = withHand(withHand(table, 0, { wheat: 2, ore: 3 }), 1, { wool: 1 });
    expect(settleByValue(withHand(held, 2, { wood: 1 }))).toEqual({
      type: 'confirm-trade',
      offer: 7,
      partner: 2,
    });
  });
});

describe('settleOwnOffers with several answers', () => {
  it('judges a bad counter-offer on its own, whatever another seat answered', () => {
    const bad = { kind: 'counter', give: { wool: 1 }, receive: { ore: 3 } } as const;
    const offer = makeOffer({
      recipients: [1, 2],
      answers: [
        { seat: 1, answer: { kind: 'refuse' } },
        { seat: 2, answer: bad },
      ],
    });
    const table = withBuilding(withOffers(makeMainPhase(0), offer), 0, 30);
    const held = withHand(withHand(table, 0, { wheat: 2, ore: 3 }), 2, { wool: 1 });
    expect(settleByValue(held)?.type).toBe('withdraw-trade');
  });

  it('confirms the good one, and never the bad one on the terms of the other', () => {
    const bad = { kind: 'counter', give: { wool: 1 }, receive: { ore: 3 } } as const;
    const offers = [
      makeOffer({ recipients: [2], answers: [{ seat: 2, answer: bad }] }),
      makeOffer({ id: 8, recipients: [2], answers: [{ seat: 2, answer: ACCEPT }] }),
    ];
    const table = withBuilding(withOffers(makeMainPhase(0), ...offers), 0, 30);
    const held = withHand(withHand(table, 0, { wheat: 2, ore: 3 }), 2, { wool: 1, wood: 1 });
    expect(settleByValue(held)).toEqual({
      type: 'confirm-trade',
      offer: 8,
      partner: 2,
    });
  });
});

function readyToWin(state: GameState, seats: readonly number[]): GameState {
  const close = { ...state, settings: { ...state.settings, pointTarget: 3 } };
  return seats.reduce(
    (placed, seat) => withHand(withBuilding(placed, seat, 10 + seat * 10), seat, { wood: 6 }),
    close,
  );
}

describe('a partner who could win in one turn', () => {
  it('is never the one its own offer is confirmed with', () => {
    const offer = makeOffer({ recipients: [2], answers: [{ seat: 2, answer: ACCEPT }] });
    const held = withHand(withOffers(makeMainPhase(0), offer), 0, { ore: 1 });
    expect(settleByValue(readyToWin(held, [2]))).toEqual({
      type: 'withdraw-trade',
      offer: 7,
    });
  });

  it('is judged on the terms of its counter-offer, not on those of the offer', () => {
    const table = makeMainPhase(0, { pointTarget: 2 });
    const confirmWith = (receive: number) => {
      const answer = { kind: 'counter', give: { ore: 1 }, receive: { wood: receive } } as const;
      const offer = makeOffer({
        give: { wood: 1 },
        receive: { ore: 1 },
        recipients: [2],
        answers: [{ seat: 2, answer }],
      });
      const placed = withBuilding(withBuilding(withOffers(table, offer), 2, 12), 0, 30);
      const paid = withHand(placed, 0, { wheat: 2, ore: 2, wood: 3 });
      return settleByValue(withHand(paid, 2, { ore: 2 }))?.type;
    };
    expect(confirmWith(1)).toBe('confirm-trade');
    expect(confirmWith(2)).toBe('withdraw-trade');
  });

  it('is left out of the offer, and no offer goes out when every seat could win', () => {
    const rolled = justRolled(withHand(makeMainPhase(0), 0, { wheat: 2, ore: 2, wood: 3 }));
    expect(proposeOneOffer(viewOf(readyToWin(rolled, [2]), 0))).toMatchObject({
      type: 'offer-trade',
      recipients: [1, 3],
    });
    expect(proposeOneOffer(viewOf(readyToWin(rolled, [1, 2, 3]), 0))).toBeNull();
  });
});

describe('proposeOneOffer', () => {
  it('offers a spare card for the one card its city lacks, to every other seat, just after rolling', () => {
    const state = justRolled(
      withHand(makeMainPhase(0), 0, { wheat: 2, ore: 2, wood: 3, brick: 1 }),
    );
    expect(proposeOneOffer(viewOf(state, 0))).toEqual({
      type: 'offer-trade',
      give: { wood: 1 },
      receive: { ore: 1 },
      recipients: [1, 2, 3],
    });
  });

  it('gives the card it holds the most of beyond the build', () => {
    expect(offerFor({ wheat: 5, brick: 2 })).toMatchObject({ give: { wheat: 1 } });
    expect(offerFor({ wheat: 3, brick: 2 })).toMatchObject({ give: { brick: 1 } });
  });

  it('looks at the settlement, then the card, when the city is out of reach', () => {
    const settlement = justRolled(
      withHand(makeMainPhase(0), 0, { wood: 1, brick: 1, wheat: 1, ore: 2 }),
    );
    expect(proposeOneOffer(viewOf(settlement, 0))).toEqual({
      type: 'offer-trade',
      give: { ore: 1 },
      receive: { wool: 1 },
      recipients: [1, 2, 3],
    });
    const card = justRolled(withHand(makeMainPhase(0), 0, { wool: 2, wheat: 1 }));
    expect(proposeOneOffer(viewOf(card, 0))).toEqual({
      type: 'offer-trade',
      give: { wool: 1 },
      receive: { ore: 1 },
      recipients: [1, 2, 3],
    });
  });

  it('proposes nothing without a spare card, with two cards missing or with a build it can pay', () => {
    expect(
      proposeOneOffer(viewOf(justRolled(withHand(makeMainPhase(0), 0, { wool: 1, wheat: 1 })), 0)),
    ).toBeNull();
    expect(
      proposeOneOffer(viewOf(justRolled(withHand(makeMainPhase(0), 0, { wood: 5 })), 0)),
    ).toBeNull();
    expect(
      proposeOneOffer(
        viewOf(justRolled(withHand(makeMainPhase(0), 0, { ore: 1, wheat: 2, wool: 3 })), 0),
      ),
    ).toBeNull();
  });

  it('proposes nothing in a rush while another seat waits for its cards', () => {
    const rush = justRolled(withHand(makeRushGame(), 2, { wheat: 2, ore: 2, wood: 3 }));
    const propose = (pending: GameState['pending']) =>
      proposeOneOffer(viewOf({ ...rush, pending }, 2));
    expect([
      propose([{ kind: 'take-cards', seat: 0, from: 2, count: 2 }]),
      propose([{ kind: 'give-commodity', seat: 0, to: 2 }]),
    ]).toEqual([null, null]);
    expect(
      [
        propose([{ kind: 'take-cards', seat: 0, from: 1, count: 2 }]),
        propose([{ kind: 'give-commodity', seat: 0, to: 1 }]),
        propose([{ kind: 'choose-aqueduct-resource', seat: 0 }]),
        propose([{ kind: 'take-progress-card', seat: 0, from: 2 }]),
        propose([{ kind: 'give-cards', seat: 0, to: 2, count: 1 }]),
      ].map((offer) => offer?.type),
    ).toEqual(Array.from({ length: 5 }, () => 'offer-trade'));
  });

  it('proposes once a turn, on its own turn or in a live rush', () => {
    const hand = { wheat: 2, ore: 2, wood: 3 };
    const rolled = justRolled(withHand(makeMainPhase(0), 0, hand));
    expect(proposeOneOffer(viewOf({ ...rolled, revision: 10 }, 0))).toBeNull();
    expect(proposeOneOffer(viewOf(withOffers(rolled, makeOffer()), 0))).toBeNull();
    expect(proposeOneOffer(viewOf(justRolled(withHand(makeMainPhase(1), 0, hand)), 0))).toBeNull();
    expect(proposeOneOffer(viewOf({ ...rolled, phase: 'roll' }, 0))).toBeNull();
    const rush = justRolled(withHand(makeRushGame(), 2, hand));
    expect(proposeOneOffer(viewOf(rush, 2))).toMatchObject({
      type: 'offer-trade',
      recipients: [0, 1, 3],
    });
  });
});

function readRecipients(state: GameState): readonly number[] | null {
  const offer = proposeOneOffer(viewOf(justRolled(state), 0));
  return offer?.type === 'offer-trade' ? offer.recipients : null;
}

describe('an exchange a player declined', () => {
  const TURN = 5;
  const HAND = { wheat: 2, ore: 2, wood: 3 };
  const declinedBy = (seat: number, turn = TURN) => ({
    seat,
    give: { wood: 1 },
    receive: { ore: 1 },
    turn,
  });
  const atTurn = (number: number, declinedTerms: GameState['declinedTerms']): GameState => ({
    ...withHand(makeMainPhase(0), 0, HAND),
    turn: { seat: 0, number, hasRolled: true, buildWindow: null },
    declinedTerms,
  });

  it('is not proposed to them for two rounds, while the others still hear it', () => {
    const lastTurn = TURN + DECLINED_TERMS_MEMORY_ROUNDS * makeMainPhase(0).seats.length;
    expect(DECLINED_TERMS_MEMORY_ROUNDS).toBe(2);
    expect(readRecipients(atTurn(TURN, [declinedBy(1)]))).toEqual([2, 3]);
    expect(readRecipients(atTurn(lastTurn, [declinedBy(1)]))).toEqual([2, 3]);
    expect(readRecipients(atTurn(lastTurn + 1, [declinedBy(1)]))).toEqual([1, 2, 3]);
    expect(
      readRecipients(
        atTurn(
          TURN,
          [1, 2, 3].map((seat) => declinedBy(seat)),
        ),
      ),
    ).toBeNull();
    const otherCards = { ...declinedBy(1), give: { wool: 1 } };
    expect(readRecipients(atTurn(TURN, [otherCards]))).toEqual([1, 2, 3]);
  });

  it('counts the rounds of a rush by its rolls', () => {
    const rush = withHand(makeRushGame(), 0, HAND);
    const atRoll = (interval: number): GameState => ({
      ...rush,
      rush: { ...makeRushGame().rush, interval },
      declinedTerms: [declinedBy(1)],
    });
    expect(readRecipients(atRoll(TURN + DECLINED_TERMS_MEMORY_ROUNDS))).toEqual([2, 3]);
    expect(readRecipients(atRoll(TURN + DECLINED_TERMS_MEMORY_ROUNDS + 1))).toEqual([1, 2, 3]);
  });
});
