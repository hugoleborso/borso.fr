import { describe, expect, it } from 'vitest';
import type { GameState, TradeOffer } from '@domain/game-state.types';
import { makeMainPhase, withBuilding, withHand } from '@domain/rules/game-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import { answerByValue } from './bot-trade.core';
import { answerAsSolid } from './solid-trade.core';

function makeOffer(from: number): TradeOffer {
  return {
    id: 3,
    from,
    give: { ore: 1 },
    receive: { wood: 1 },
    recipients: [0],
    answers: [],
    expiresAt: null,
  };
}

function leadBy(state: GameState, seat: number): GameState {
  return { ...state, awards: { ...state.awards, largestArmy: seat } };
}

function cityShort(): GameState {
  return withHand(withBuilding(makeMainPhase(1), 0, 30), 0, { wheat: 2, ore: 2, wood: 1 });
}

// @FollowsBlueprint test-pure-unit
describe('answerAsSolid', () => {
  it('declines to feed the leader an offer an Amateur takes', () => {
    const led = leadBy(cityShort(), 1);
    const offer = makeOffer(1);
    expect(answerByValue(viewOf(led, 0), offer, 'builder')).toBe('accept');
    expect(answerAsSolid(viewOf(led, 0), offer, 'builder')).toBe('refuse');
    expect(answerAsSolid(viewOf(leadBy(cityShort(), 2), 0), offer, 'builder')).toBe('accept');
  });
});
