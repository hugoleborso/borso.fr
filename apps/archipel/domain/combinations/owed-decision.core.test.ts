import { describe, expect, it } from 'vitest';
import {
  makeDefender,
  withCities,
  withCitiesSeat,
  withDefenders,
} from '../cities/cities-fixture.test-utils';
import type { ProgressCardPlay } from '../cities/cities.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { listLegalActions } from '../rules/legal-actions.core';
import {
  changeSeat,
  listPathEdges,
  withBuilding,
  withDevelopmentCards,
  withHand,
  withRoads,
} from '../rules/game-fixture.test-utils';
import { actAt, refusalAt } from '../rush/rush-fixture.test-utils';
import { makeRushWith } from './combination-fixture.test-utils';
import { fitDecision, fitOwedDecisions, countOwedCards } from './owed-decision.core';

const NO_CARDS = { science: {}, trade: {}, politics: {} };
const EMPTY_BANK = { paper: 5 };

function makeTable(): GameState {
  return makeRushWith(['cities']);
}

function play(card: ProgressCardPlay) {
  return { type: 'play-progress-card', card } as const;
}

function holdSabotages(count: number): GameState {
  return withCitiesSeat(makeTable(), 0, { progressCards: { sabotage: count } });
}

function buildExchange(seat: number): PendingDecision {
  return { kind: 'give-commodity', seat, to: 0 };
}

// @FollowsBlueprint test-pure-unit
describe('fitDecision', () => {
  it('counts what the payer still holds, and drops a debt nobody can pay', () => {
    const table = withHand(makeTable(), 1, { wood: 1, coin: 1 });
    const discard = { kind: 'discard', seat: 1, count: 4, cause: 'sabotage' } as const;
    const gift = { kind: 'give-cards', seat: 1, to: 0, count: 1 } as const;
    const take = { kind: 'take-cards', seat: 0, from: 1, count: 3 } as const;
    expect([
      fitDecision(table, discard),
      fitDecision(table, gift),
      fitDecision(table, take),
    ]).toEqual([{ ...discard, count: 2 }, gift, { ...take, count: 2 }]);
    const broke = withHand(table, 1, {});
    expect([discard, gift, take].map((decision) => fitDecision(broke, decision))).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('keeps the victims who still hold a card, and drops a theft from nobody', () => {
    const table = withHand(makeTable(), 1, { wood: 1 });
    const steal = { kind: 'steal', seat: 0, victims: [1, 2] } as const;
    expect(fitDecision(table, steal)).toEqual({ ...steal, victims: [1] });
    expect(fitDecision(withHand(table, 1, {}), steal)).toBeNull();
  });

  it('drops a choice of resource once the bank holds none', () => {
    const table = makeTable();
    const dry = { ...table, bank: EMPTY_BANK };
    const gold = { kind: 'choose-gold', seat: 0, count: 2 } as const;
    const aqueduct = { kind: 'choose-aqueduct-resource', seat: 0 } as const;
    expect([fitDecision(table, gold), fitDecision(table, aqueduct)]).toEqual([gold, aqueduct]);
    expect([fitDecision(dry, gold), fitDecision(dry, aqueduct)]).toEqual([null, null]);
  });

  it('offers the barbarians only the cities that still stand', () => {
    const table = withBuilding(withBuilding(makeTable(), 1, 1, 'city'), 1, 30);
    const pillage = { kind: 'choose-pillaged-city', seat: 1, cities: [1, 30] } as const;
    expect(fitDecision(table, pillage)).toEqual({ ...pillage, cities: [1] });
    expect(fitDecision(table, { ...pillage, cities: [30] })).toBeNull();
  });

  it('drops a chased defender whose place in the supply another defender took', () => {
    const relocate = { kind: 'relocate-defender', seat: 0, from: 5, level: 'basic' } as const;
    const single = withDefenders(makeTable(), [makeDefender(0, 1)]);
    expect(fitDecision(single, relocate)).toEqual(relocate);
    expect(fitDecision(withDefenders(single, [makeDefender(0, 3)]), relocate)).toBeNull();
  });

  it('drops a deserter with no spot left, and a desertion with no defender left', () => {
    const table = makeTable();
    const place = { kind: 'place-deserted-defender', seat: 0, level: 'basic' } as const;
    expect(fitDecision(table, place)).toBeNull();
    const linked = withRoads(table, 0, listPathEdges(table, [1, 2]));
    expect(fitDecision(linked, place)).toEqual(place);
    const remove = { kind: 'remove-defender', seat: 1, for: 0 } as const;
    const own = withDefenders(table, [makeDefender(0, 1)]);
    expect(fitDecision(own, remove)).toBeNull();
    expect(fitDecision(withDefenders(own, [makeDefender(1, 30)]), remove)).toEqual(remove);
  });

  it('drops the return of a progress card once the hand is back to its limit', () => {
    const decision = { kind: 'discard-progress-card', seat: 0 } as const;
    expect([
      fitDecision(holdSabotages(4), decision),
      fitDecision(holdSabotages(5), decision),
    ]).toEqual([null, decision]);
  });

  it('drops a reward once every deck is empty, and a spying once the victim holds no card', () => {
    const reward = { kind: 'choose-progress-reward', seat: 0 } as const;
    const empty = withCities(makeTable(), { progressDecks: NO_CARDS });
    expect(fitDecision(empty, reward)).toBeNull();
    const last = withCities(empty, { progressDecks: { ...NO_CARDS, politics: { spy: 1 } } });
    expect(fitDecision(last, reward)).toEqual(reward);
    const spying = { kind: 'take-progress-card', seat: 0, from: 1 } as const;
    expect(fitDecision(empty, spying)).toBeNull();
    const spied = withCitiesSeat(empty, 1, { progressCards: { spy: 1 } });
    expect(fitDecision(spied, spying)).toEqual(spying);
  });

  it('drops an exchange once the giver has no commodity or the player no resource', () => {
    const exchange = { kind: 'give-commodity', seat: 1, to: 0 } as const;
    const table = withHand(withHand(makeTable(), 1, { coin: 1 }), 0, { wool: 1 });
    expect(fitDecision(table, exchange)).toEqual(exchange);
    expect(fitDecision(withHand(table, 1, { wool: 1 }), exchange)).toBeNull();
    expect(fitDecision(withHand(table, 0, { coin: 1 }), exchange)).toBeNull();
  });

  it('always keeps the move of the blocker', () => {
    const move = { kind: 'move-blocker', seat: 0, blockers: ['blocker'] } as const;
    expect(fitDecision(makeTable(), move)).toBe(move);
  });
});

describe('fitOwedDecisions', () => {
  it('drops only the decisions nobody can answer any more', () => {
    const kept: PendingDecision = { kind: 'choose-aqueduct-resource', seat: 2 };
    const table = {
      ...makeTable(),
      pending: [{ kind: 'give-cards' as const, seat: 1, to: 0, count: 1 }, kept],
    };
    expect(fitOwedDecisions(table).pending).toEqual([kept]);
  });
});

describe('countOwedCards', () => {
  const table = withHand(withHand(makeTable(), 0, { wood: 2, ore: 1, coin: 1 }), 1, { wool: 3 });
  const owed = (pending: readonly PendingDecision[], seat: number) =>
    countOwedCards({ ...table, pending }, seat);

  it('holds the whole hand of a seat that gives, discards or is taken from', () => {
    const hand = { wool: 3 };
    expect(owed([{ kind: 'take-cards', seat: 0, from: 1, count: 1 }], 1)).toEqual(hand);
    expect(owed([{ kind: 'give-cards', seat: 1, to: 0, count: 1 }], 1)).toEqual(hand);
    expect(owed([{ kind: 'give-commodity', seat: 1, to: 0 }], 1)).toEqual(hand);
    expect(owed([{ kind: 'discard', seat: 1, count: 1, cause: 'sabotage' }], 1)).toEqual(hand);
  });

  it('holds one resource per exchange still to come, those the rule gives back', () => {
    expect(owed([buildExchange(1)], 0)).toEqual({ wood: 1 });
    expect(owed([buildExchange(1), buildExchange(2), buildExchange(3)], 0)).toEqual({
      wood: 2,
      ore: 1,
    });
  });

  it('holds nothing of a seat that owes no card', () => {
    expect(owed([{ kind: 'take-cards', seat: 1, from: 0, count: 1 }], 1)).toEqual({});
    expect(owed([{ kind: 'choose-aqueduct-resource', seat: 1 }], 1)).toEqual({});
    expect(owed([{ kind: 'give-commodity', seat: 0, to: 2 }], 1)).toEqual({});
    expect(owed([{ kind: 'give-cards', seat: 0, to: 1, count: 1 }], 1)).toEqual({});
  });
});

function makeRobbed(): GameState {
  const leader = withBuilding(withHand(makeTable(), 1, { wood: 5 }), 1, 30, 'city');
  return actAt(
    withCitiesSeat(leader, 0, { progressCards: { 'take-from-leader': 1 } }),
    0,
    play({ kind: 'take-from-leader', victim: 1 }),
  );
}

describe('a seat that owes cards in a rush', () => {
  const TRADE = { type: 'trade-with-bank', give: { wood: 4 }, receive: { ore: 1 } } as const;

  it('keeps playing but spends none of its cards until the other seat took them', () => {
    const robbed = makeRobbed();
    expect(robbed.pending).toEqual([{ kind: 'take-cards', seat: 0, from: 1, count: 2 }]);
    expect(refusalAt(robbed, 1, TRADE)).toBe('insufficient-resources');
    expect(listLegalActions(robbed, 1)).toEqual([{ type: 'vote-done' }]);
    const taken = actAt(withHand(robbed, 1, { wood: 6 }), 0, {
      type: 'take-cards',
      cards: { wood: 2 },
    });
    expect(taken.seats.map((seat) => seat.hand)).toEqual([{ wood: 2 }, { wood: 4 }, {}, {}]);
    expect(refusalAt(taken, 1, TRADE)).toBeNull();
  });

  it('keeps every held card through an action that costs none', () => {
    const robbed = withDevelopmentCards(makeRobbed(), 1, { 'road-building': 1 });
    const played = actAt(robbed, 1, {
      type: 'play-development-card',
      card: { kind: 'road-building' },
    });
    expect([played.seats[1]?.hand, played.seats[1]?.freeRoads]).toEqual([{ wood: 5 }, 2]);
  });

  it('is not paid with through an offer it accepted before', () => {
    const robbed = makeRobbed();
    const offer = {
      id: 9,
      from: 2,
      give: { ore: 1 },
      receive: { wood: 1 },
      recipients: [1],
      answers: [{ seat: 1, answer: { kind: 'accept' as const } }],
      expiresAt: null,
    };
    const trading = { ...withHand(robbed, 2, { ore: 1 }), trades: [offer] };
    const confirm = { type: 'confirm-trade', offer: 9, partner: 1 } as const;
    expect(refusalAt(trading, 2, confirm)).toBe('insufficient-resources');
    expect(refusalAt({ ...trading, pending: [] }, 2, confirm)).toBeNull();
    expect(refusalAt(trading, 2, { ...confirm, partner: 99 })).toBe('partner-has-not-accepted');
  });

  it('owes less once a card of another seat took some of its hand', () => {
    const table = withHand(
      withCitiesSeat(withCitiesSeat(makeTable(), 0, { progressCards: { sabotage: 1 } }), 2, {
        progressCards: { 'resource-levy': 1 },
      }),
      1,
      { wood: 3 },
    );
    const sabotaged = actAt(table, 0, play({ kind: 'sabotage' }));
    const poorer = changeSeat(sabotaged, 1, { hand: { wood: 1 } });
    const levied = actAt(poorer, 2, play({ kind: 'resource-levy', resource: 'wood' }));
    expect([levied.pending, levied.seats[1]?.hand]).toEqual([[], {}]);
  });

  it('answers its decisions one at a time, in the order they came', () => {
    const table = {
      ...withHand(makeTable(), 1, { wood: 2, coin: 1 }),
      pending: [
        { kind: 'give-cards' as const, seat: 1, to: 0, count: 1 },
        { kind: 'choose-aqueduct-resource' as const, seat: 3 },
        { kind: 'give-cards' as const, seat: 1, to: 2, count: 1 },
      ],
    };
    const first = actAt(table, 1, { type: 'give-cards', cards: { wood: 1 } });
    expect(first.pending).toEqual(table.pending.slice(1));
    const second = actAt(first, 1, { type: 'give-cards', cards: { coin: 1 } });
    expect(second.pending).toEqual(table.pending.slice(1, 2));
    expect(second.seats.map((seat) => seat.hand)).toEqual([
      { wood: 1 },
      { wood: 1 },
      { coin: 1 },
      {},
    ]);
  });

  it('puts the deserter it caused in the place of the answered decision', () => {
    const base = makeTable();
    const linked = withRoads(base, 0, listPathEdges(base, [1, 2]));
    const table = {
      ...withDefenders(linked, [makeDefender(1, 30)]),
      pending: [
        { kind: 'remove-defender' as const, seat: 1, for: 0 },
        { kind: 'choose-aqueduct-resource' as const, seat: 3 },
      ],
    };
    const deserted = actAt(table, 1, { type: 'remove-defender', vertex: 30 });
    expect(deserted.pending).toEqual([
      { kind: 'place-deserted-defender', seat: 0, level: 'basic' },
      { kind: 'choose-aqueduct-resource', seat: 3 },
    ]);
  });
});
