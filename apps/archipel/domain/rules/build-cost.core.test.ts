import { describe, expect, it } from 'vitest';
import {
  BUILD_COSTS,
  canAfford,
  moveCardsBetweenSeats,
  moveCardsFromBank,
  moveCardsToBank,
  payFor,
} from './build-cost.core';
import { makeLobby, withHand } from './game-fixture.test-utils';

// @FollowsBlueprint test-pure-unit
describe('build costs', () => {
  it('price each piece as the genre does', () => {
    expect(BUILD_COSTS).toEqual({
      road: { wood: 1, brick: 1 },
      settlement: { wood: 1, brick: 1, wheat: 1, wool: 1 },
      city: { wheat: 2, ore: 3 },
      'development-card': { wool: 1, wheat: 1, ore: 1 },
    });
  });

  it('are affordable only with every card of the price', () => {
    const state = withHand(makeLobby(), 0, { wood: 1, brick: 1 });
    expect([canAfford(state, 0, 'road'), canAfford(state, 0, 'settlement')]).toEqual([true, false]);
  });

  it('go to the bank when paid', () => {
    const paid = payFor(withHand(makeLobby(), 0, { wood: 2, brick: 1 }), 0, 'road');
    expect([paid.seats[0]?.hand, paid.bank.wood, paid.bank.brick]).toEqual([{ wood: 1 }, 20, 20]);
  });

  it('move cards between the bank and seats, and between two seats', () => {
    const lobby = makeLobby();
    const given = moveCardsFromBank(lobby, 1, { ore: 2 });
    expect([given.seats[1]?.hand, given.bank.ore]).toEqual([{ ore: 2 }, 17]);
    const returned = moveCardsToBank(given, 1, { ore: 1 });
    expect([returned.seats[1]?.hand, returned.bank.ore]).toEqual([{ ore: 1 }, 18]);
    const passed = moveCardsBetweenSeats(given, 1, 3, { ore: 2 });
    expect([passed.seats[1]?.hand, passed.seats[3]?.hand]).toEqual([{}, { ore: 2 }]);
  });
});
