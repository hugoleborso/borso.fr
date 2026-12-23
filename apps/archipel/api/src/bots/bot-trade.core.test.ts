import { describe, expect, it } from 'vitest';
import type { GameState, TradeAnswerEntry, TradeOffer } from '@domain/game-state.types';
import { makeMainPhase, withBuilding, withHand } from '@domain/rules/game-fixture.test-utils';
import { makeRushGame } from '@domain/rush/rush-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import {
  answerByCount,
  answerByValue,
  isNearTarget,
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

describe('isNearTarget', () => {
  it('flags a seat two points from the target, and an unknown seat as having no point', () => {
    const close = {
      ...makeMainPhase(0),
      settings: { ...makeMainPhase(0).settings, pointTarget: 3 },
    };
    expect(isNearTarget(viewOf(withBuilding(close, 2, 12), 1), makeOffer({ from: 2 }))).toBe(true);
    expect(isNearTarget(viewOf(close, 1), makeOffer({ from: 2 }))).toBe(false);
    expect(isNearTarget(viewOf(withBuilding(close, 2, 12), 1), makeOffer({ from: 9 }))).toBe(false);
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
});

describe('settleOwnOffers', () => {
  it('confirms with a partner who accepted', () => {
    const offer = makeOffer({ answers: [{ seat: 2, answer: ACCEPT }] });
    const state = withHand(withHand(withOffers(makeMainPhase(0), offer), 0, { ore: 1 }), 2, {
      wood: 1,
    });
    expect(settleOwnOffers(viewOf(state, 0), 'merchant')).toEqual({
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
    expect(settleOwnOffers(viewOf(withOffers(makeMainPhase(0), refused), 0), 'merchant')).toEqual({
      type: 'withdraw-trade',
      offer: 7,
    });
    const open = makeOffer({ answers: [{ seat: 1, answer: REFUSE }] });
    expect(settleOwnOffers(viewOf(withOffers(makeMainPhase(0), open), 0), 'merchant')).toBeNull();
    const foreign = makeOffer({
      from: 1,
      recipients: [0],
      answers: [{ seat: 0, answer: ACCEPT }],
    });
    expect(
      settleOwnOffers(viewOf(withOffers(makeMainPhase(1), foreign), 0), 'merchant'),
    ).toBeNull();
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
    expect(settleOwnOffers(viewOf(short, 0), 'merchant')).toEqual({
      type: 'confirm-trade',
      offer: 7,
      partner: 1,
    });
  });

  it('withdraws rather than confirm a counter-offer that breaks its city', () => {
    const greedy = counteredBy(1, { kind: 'counter', give: { wool: 1 }, receive: { ore: 3 } });
    expect(settleOwnOffers(viewOf(greedy, 0), 'merchant')).toEqual({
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
    expect(settleOwnOffers(viewOf(withHand(held, 2, { wood: 1 }), 0), 'merchant')).toEqual({
      type: 'confirm-trade',
      offer: 7,
      partner: 2,
    });
  });
});

function nearTarget(state: GameState, seats: readonly number[]): GameState {
  const close = { ...state, settings: { ...state.settings, pointTarget: 3 } };
  return seats.reduce((placed, seat) => withBuilding(placed, seat, 10 + seat * 10), close);
}

describe('a partner two points from the target', () => {
  it('is never the one its own offer is confirmed with', () => {
    const offer = makeOffer({ recipients: [2], answers: [{ seat: 2, answer: ACCEPT }] });
    const held = withHand(withOffers(makeMainPhase(0), offer), 0, { ore: 1 });
    const state = nearTarget(withHand(held, 2, { wood: 1 }), [2]);
    expect(settleOwnOffers(viewOf(state, 0), 'merchant')).toEqual({
      type: 'withdraw-trade',
      offer: 7,
    });
  });

  it('is left out of the offer, and no offer goes out when every seat is that close', () => {
    const rolled = justRolled(withHand(makeMainPhase(0), 0, { wheat: 2, ore: 2, wood: 3 }));
    expect(proposeOneOffer(viewOf(nearTarget(rolled, [2]), 0))).toMatchObject({
      type: 'offer-trade',
      recipients: [1, 3],
    });
    expect(proposeOneOffer(viewOf(nearTarget(rolled, [1, 2, 3]), 0))).toBeNull();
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
