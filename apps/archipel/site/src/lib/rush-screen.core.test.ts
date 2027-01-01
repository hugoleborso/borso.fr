import type { TradeOffer } from '@domain/game-state.types';
import type { RushState } from '@domain/rush/rush.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import {
  canAcceptOffer,
  countRushVotes,
  formatTally,
  isRushPaused,
  listIncomingOffers,
  measureGameLength,
  readCornerTally,
  selectMainAction,
  selectRushCorner,
  describeRushOffer,
} from './rush-screen.core';

const LIVE: RushState = {
  interval: 3,
  clock: { kind: 'running', nextRollAt: '2026-12-21T10:00:00.000Z' },
  votedDone: [],
  nextBlockerMover: 0,
};
const PAUSED: RushState = {
  ...LIVE,
  clock: { kind: 'paused', setAside: [] },
};

function withRush(rush: RushState, change: Partial<SeatView> = {}): SeatView {
  const base = makeFixtureView();
  return makeFixtureView({
    phase: 'rush-live',
    turn: null,
    rush,
    seats: base.seats.map((seat) =>
      seat.seat === 2
        ? { ...seat, controller: { kind: 'bot', profile: { level: 'casual', style: 'merchant' } } }
        : seat,
    ),
    legalActions: [],
    ...change,
  });
}

function makeOffer(change: Partial<TradeOffer>): TradeOffer {
  return {
    id: 1,
    from: 1,
    give: { wood: 1 },
    receive: { ore: 1 },
    recipients: [0, 2],
    answers: [],
    expiresAt: null,
    ...change,
  };
}

describe('countRushVotes', () => {
  it('counts the votes cast against the human voters only', () => {
    expect(countRushVotes(withRush({ ...LIVE, votedDone: [1, 2] }))).toStrictEqual({
      votes: 1,
      voters: 3,
    });
  });

  it('counts no vote outside a rush game', () => {
    expect(countRushVotes(makeFixtureView()).votes).toBe(0);
  });
});

describe('isRushPaused', () => {
  it('tells a paused clock from a running one and from a game without a clock', () => {
    expect(isRushPaused(withRush(PAUSED))).toBe(true);
    expect(isRushPaused(withRush(LIVE))).toBe(false);
    expect(isRushPaused(makeFixtureView())).toBe(false);
  });
});

describe('selectRushCorner', () => {
  it('stays out of a game that is not a rush or still in setup', () => {
    expect(selectRushCorner(makeFixtureView())).toBeNull();
    expect(selectRushCorner(withRush(LIVE, { phase: 'setup' }))).toBeNull();
    expect(
      selectRushCorner(
        withRush(
          { ...LIVE, votedDone: [0] },
          { phase: 'setup', legalActions: [{ type: 'vote-done' }] },
        ),
      ),
    ).toBeNull();
    expect(
      selectRushCorner(makeFixtureView({ phase: 'main', legalActions: [{ type: 'vote-done' }] })),
    ).toBeNull();
  });

  it('shows the pause while the clock is paused', () => {
    expect(selectRushCorner(withRush(PAUSED))).toStrictEqual({ kind: 'paused' });
  });

  it('offers the vote with the tally when the vote is legal', () => {
    const vote = { type: 'vote-done' } as const;
    expect(selectRushCorner(withRush(LIVE, { legalActions: [vote] }))).toStrictEqual({
      kind: 'vote-done',
      action: vote,
      tally: { votes: 0, voters: 3 },
    });
  });

  it('shows the cast vote with the tally once the seat voted', () => {
    expect(selectRushCorner(withRush({ ...LIVE, votedDone: [0] }))).toStrictEqual({
      kind: 'voted',
      tally: { votes: 1, voters: 3 },
    });
  });

  it('shows nothing when the seat neither votes nor voted, or watches', () => {
    expect(selectRushCorner(withRush(LIVE, { legalActions: [{ type: 'end-turn' }] }))).toBeNull();
    const spectating = {
      ...withRush({ ...LIVE, votedDone: [0] }),
      viewer: { kind: 'spectator' },
    } as const;
    expect(selectRushCorner(spectating)).toBeNull();
  });
});

describe('selectMainAction', () => {
  it('gives the vote of a rush first, then the action of the turn', () => {
    const roll = { type: 'roll' } as const;
    const vote = { type: 'vote-done' } as const;
    const legalActions = [roll, vote];
    expect(selectMainAction(withRush(LIVE, { legalActions })).kind).toBe('vote-done');
    expect(selectMainAction(makeFixtureView({ legalActions }))).toEqual({
      kind: 'roll',
      action: roll,
    });
  });

  it('gives nothing to a spectator, even while the rush is paused', () => {
    const spectating = { ...withRush(PAUSED), viewer: { kind: 'spectator' } } as const;
    expect(selectMainAction(spectating)).toStrictEqual({ kind: 'wait' });
  });
});

describe('listIncomingOffers', () => {
  it('keeps the offers sent to the seat that it has not answered', () => {
    const waiting = makeOffer({ id: 1 });
    const answered = makeOffer({ id: 2, answers: [{ seat: 0, answer: { kind: 'refuse' } }] });
    const elsewhere = makeOffer({ id: 3, recipients: [2] });
    const answeredByOther = makeOffer({
      id: 4,
      answers: [{ seat: 2, answer: { kind: 'accept' } }],
    });
    expect(
      listIncomingOffers(
        withRush(LIVE, { trades: [waiting, answered, elsewhere, answeredByOther] }),
      ),
    ).toStrictEqual([waiting, answeredByOther]);
  });

  it('lists none in a classic game, whose received offer the dock shows alone', () => {
    expect(listIncomingOffers(makeFixtureView({ trades: [makeOffer({ id: 1 })] }))).toEqual([]);
  });
});

describe('canAcceptOffer', () => {
  it('lets the seat accept only an offer whose acceptance is legal', () => {
    const offer = makeOffer({ id: 5 });
    const accept = { type: 'answer-trade', offer: 5, answer: { kind: 'accept' } } as const;
    const refuse = { type: 'answer-trade', offer: 5, answer: { kind: 'refuse' } } as const;
    const otherOffer = { type: 'answer-trade', offer: 6, answer: { kind: 'accept' } } as const;
    expect(canAcceptOffer(withRush(LIVE, { legalActions: [refuse, accept] }), offer)).toBe(true);
    expect(canAcceptOffer(withRush(LIVE, { legalActions: [refuse, otherOffer] }), offer)).toBe(
      false,
    );
    expect(canAcceptOffer(withRush(LIVE, { legalActions: [{ type: 'vote-done' }] }), offer)).toBe(
      false,
    );
    const withdraw = { type: 'withdraw-trade', offer: 5 } as const;
    expect(canAcceptOffer(withRush(LIVE, { legalActions: [withdraw] }), offer)).toBe(false);
  });
});

describe('measureGameLength', () => {
  it('counts the rolls of a rush game and the turns of any other', () => {
    expect(measureGameLength(withRush({ ...LIVE, interval: 42 }))).toStrictEqual({
      unit: 'rolls',
      count: 42,
    });
    expect(
      measureGameLength(
        makeFixtureView({ turn: { seat: 0, number: 9, hasRolled: true, buildWindow: null } }),
      ),
    ).toStrictEqual({ unit: 'turns', count: 9 });
    expect(measureGameLength(makeFixtureView({ turn: null })).count).toBe(0);
  });
});

describe('formatTally', () => {
  it('writes the votes over the voters', () => {
    expect(formatTally({ votes: 2, voters: 4 })).toBe('2/4');
  });
});

describe('readCornerTally', () => {
  it('writes the tally of a corner that carries one', () => {
    expect(readCornerTally({ kind: 'voted', tally: { votes: 1, voters: 3 } })).toBe('1/3');
  });

  it('writes nothing for a corner without a tally', () => {
    expect(readCornerTally({ kind: 'paused' })).toBeNull();
  });
});

const FACTS = { offer: makeOffer({}), offerCount: 1, isSending: false, canAccept: true };

function isLong(change: Partial<TradeOffer>): boolean {
  return describeRushOffer({ ...FACTS, offer: makeOffer(change) }).hasLongSide;
}

describe('describeRushOffer', () => {
  it('shows both sides of the only offer, ready to accept', () => {
    expect(describeRushOffer(FACTS)).toStrictEqual({
      given: [{ card: 'wood', count: 1, isSeveral: false }],
      asked: [{ card: 'ore', count: 1, isSeveral: false }],
      isCounted: false,
      hasLongSide: false,
      isAcceptHeld: false,
      waitingCount: null,
    });
  });

  it('counts the offers from the second', () => {
    expect(describeRushOffer({ ...FACTS, offerCount: 2 }).waitingCount).toBe(2);
  });

  it('holds the accept while an answer leaves, or when the cards are missing', () => {
    expect(describeRushOffer({ ...FACTS, isSending: true }).isAcceptHeld).toBe(true);
    expect(describeRushOffer({ ...FACTS, canAccept: false }).isAcceptHeld).toBe(true);
  });

  it('shrinks the cards from three kinds on either side', () => {
    expect(isLong({ give: { wood: 1, brick: 1 }, receive: { ore: 1, wool: 1 } })).toBe(false);
    expect(isLong({ give: { wood: 1, brick: 1, wool: 1 } })).toBe(true);
    expect(isLong({ receive: { wood: 1, brick: 1, wool: 1 } })).toBe(true);
  });

  it('counts the cards of an offer too full to draw them all, both sides together', () => {
    const full = { give: { wood: 2, brick: 2, wool: 2 }, receive: { ore: 2, wheat: 2 } };
    expect(describeRushOffer({ ...FACTS, offer: makeOffer(full) }).isCounted).toBe(true);
  });
});
