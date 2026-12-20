import { IllegalStateError } from '@domain/illegal-state.core';
import { EVERY_DICE_PAIR } from '@domain/rules/dice.core';
import { makeLobby, makeMainPhase, withHand } from '@domain/rules/game-fixture.test-utils';
import { describe, expect, it } from 'vitest';
import { drawOutcome, type PickIndex } from './outcome-draw.core';

const pickFirst: PickIndex = () => 0;
const pickLast: PickIndex = (size) => size - 1;

// @FollowsBlueprint test-pure-unit
describe('drawOutcome', () => {
  it('draws the first seat among the seats of the game', () => {
    const sizes: number[] = [];
    const outcome = drawOutcome(
      makeLobby({ seatCount: 3 }),
      { type: 'game-started', roster: [] },
      (size) => {
        sizes.push(size);
        return 2;
      },
    );
    expect(outcome).toStrictEqual({ firstSeat: 2 });
    expect(sizes).toStrictEqual([3]);
  });

  it('draws the dice among every pair when no balanced deck is kept', () => {
    const sizes: number[] = [];
    const outcome = drawOutcome(makeMainPhase(), { type: 'roll' }, (size) => {
      sizes.push(size);
      return size - 1;
    });
    expect(outcome).toStrictEqual({ dice: EVERY_DICE_PAIR.at(-1) });
    expect(sizes).toStrictEqual([EVERY_DICE_PAIR.length]);
  });

  it('draws the dice from the balanced deck when the game keeps one', () => {
    const state = makeMainPhase();
    const balanced = {
      ...state,
      decks: { ...state.decks, balancedDice: [[2, 3] as const, [6, 6] as const] },
    };
    expect(drawOutcome(balanced, { type: 'roll' }, pickLast)).toStrictEqual({ dice: [6, 6] });
  });

  it('draws a development card weighted by what the deck holds', () => {
    const state = makeMainPhase();
    const deck = {
      ...state,
      decks: { ...state.decks, developmentCards: { knight: 1, monopoly: 2 } },
    };
    expect(drawOutcome(deck, { type: 'buy-development-card' }, pickFirst)).toStrictEqual({
      developmentCard: 'knight',
    });
    expect(drawOutcome(deck, { type: 'buy-development-card' }, pickLast)).toStrictEqual({
      developmentCard: 'monopoly',
    });
  });

  it('steals a card weighted by the hand of the victim', () => {
    const state = withHand(makeMainPhase(), 1, { brick: 1, ore: 2 });
    expect(drawOutcome(state, { type: 'steal', victim: 1 }, pickFirst)).toStrictEqual({
      stolenCards: [{ victim: 1, card: 'brick' }],
    });
    expect(drawOutcome(state, { type: 'steal', victim: 1 }, pickLast)).toStrictEqual({
      stolenCards: [{ victim: 1, card: 'ore' }],
    });
  });

  it('refuses to draw from an empty pile', () => {
    const state = withHand(makeMainPhase(), 1, {});
    expect(() => drawOutcome(state, { type: 'steal', victim: 1 }, pickFirst)).toThrow(
      IllegalStateError,
    );
    expect(() => drawOutcome(state, { type: 'steal', victim: 1 }, pickFirst)).toThrow(
      'Nothing to draw among 0',
    );
  });

  it('draws nothing for an entry with no random part', () => {
    expect(drawOutcome(makeMainPhase(), { type: 'end-turn' }, pickFirst)).toBeNull();
  });
});
