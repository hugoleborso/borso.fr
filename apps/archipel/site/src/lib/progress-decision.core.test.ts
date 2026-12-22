import type { Action } from '@domain/action.types';
import type { PendingDecision } from '@domain/game-state.types';
import type { OwnHand, SeatView } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import {
  composeCardsAnswer,
  selectCardsDecision,
  selectChoiceDecision,
} from './progress-decision.core';

const OWN_HAND: OwnHand = {
  hand: { wood: 2, coin: 1 },
  developmentCards: {},
  developmentCardsBoughtThisTurn: {},
  progressCards: {},
  peek: null,
};

function offering(...legalActions: Action[]): SeatView {
  return makeFixtureView({ legalActions });
}

function waiting(
  pending: readonly PendingDecision[],
  ownHand: OwnHand | null = OWN_HAND,
): SeatView {
  return makeFixtureView({ phase: 'awaiting-decisions', pending, ownHand });
}

// @FollowsBlueprint test-pure-unit
describe('selectChoiceDecision', () => {
  it('lists one option per legal answer of the first kind the seat may choose', () => {
    expect(
      selectChoiceDecision(
        offering(
          { type: 'end-turn' },
          { type: 'give-commodity', commodity: 'coin' },
          { type: 'give-commodity', commodity: null },
          { type: 'give-commodity', commodity: 'paper' },
          { type: 'choose-progress-reward', track: 'trade' },
        ),
      ),
    ).toEqual({
      kind: 'give-commodity',
      options: [
        {
          key: 'coin',
          labelKey: 'commodity.coin',
          helpKey: null,
          concept: 'commodity.coin',
          colour: 'coin',
          action: { type: 'give-commodity', commodity: 'coin' },
        },
        {
          key: 'paper',
          labelKey: 'commodity.paper',
          helpKey: null,
          concept: 'commodity.paper',
          colour: 'paper',
          action: { type: 'give-commodity', commodity: 'paper' },
        },
      ],
    });
  });

  it('shows the progress decks and the progress cards as progress faces', () => {
    expect(
      selectChoiceDecision(offering({ type: 'choose-progress-reward', track: 'politics' })),
    ).toEqual({
      kind: 'choose-progress-reward',
      options: [
        {
          key: 'politics',
          labelKey: 'track.politics',
          helpKey: null,
          concept: 'track.politics',
          colour: 'progress',
          action: { type: 'choose-progress-reward', track: 'politics' },
        },
      ],
    });
    const taking = selectChoiceDecision(
      offering(
        { type: 'take-progress-card', card: null },
        { type: 'take-progress-card', card: 'spy' },
      ),
    );
    expect(
      taking?.options.map((option) => [option.key, option.labelKey, option.concept, option.colour]),
    ).toEqual([['spy', 'progress.spy', 'progress-card.spy', 'progress']]);
    expect(taking?.options.map((option) => option.helpKey)).toEqual(['progress.help.spy']);
    expect(
      selectChoiceDecision(offering({ type: 'discard-progress-card', card: 'sabotage' }))?.kind,
    ).toBe('discard-progress-card');
  });

  it('shows no sheet when no answer of that kind is offered', () => {
    expect(selectChoiceDecision(offering({ type: 'end-turn' }))).toBeNull();
    expect(selectChoiceDecision(offering({ type: 'give-commodity', commodity: null }))).toBeNull();
  });
});

describe('selectCardsDecision', () => {
  it('gives from the own hand and takes from the hand the view lets the seat see', () => {
    expect(
      selectCardsDecision(waiting([{ kind: 'give-cards', seat: 0, to: 1, count: 2 }])),
    ).toEqual({ kind: 'give-cards', hand: { wood: 2, coin: 1 }, required: 2 });
    const peeking: OwnHand = { ...OWN_HAND, peek: { kind: 'hand', seat: 1, cards: { ore: 3 } } };
    expect(
      selectCardsDecision(waiting([{ kind: 'take-cards', seat: 0, from: 1, count: 1 }], peeking)),
    ).toEqual({ kind: 'take-cards', hand: { ore: 3 }, required: 1 });
    const looking: OwnHand = {
      ...OWN_HAND,
      peek: { kind: 'progress-cards', seat: 1, cards: { spy: 1 } },
    };
    expect(
      selectCardsDecision(waiting([{ kind: 'take-cards', seat: 0, from: 1, count: 1 }], looking))
        ?.hand,
    ).toEqual({});
  });

  it('shows an empty hand when the view carries none, and nothing for another seat or decision', () => {
    expect(
      selectCardsDecision(waiting([{ kind: 'give-cards', seat: 0, to: 1, count: 1 }], null))?.hand,
    ).toEqual({});
    expect(
      selectCardsDecision(waiting([{ kind: 'take-cards', seat: 0, from: 1, count: 1 }], null))
        ?.hand,
    ).toEqual({});
    expect(
      selectCardsDecision(
        waiting([
          { kind: 'give-cards', seat: 1, to: 0, count: 1 },
          { kind: 'take-progress-card', seat: 0, from: 1 },
        ]),
      ),
    ).toBeNull();
    expect(
      selectCardsDecision(
        waiting([
          { kind: 'take-progress-card', seat: 0, from: 1 },
          { kind: 'give-cards', seat: 0, to: 1, count: 1 },
        ]),
      )?.kind,
    ).toBe('give-cards');
  });

  it('answers with the cards the seat picked', () => {
    expect(composeCardsAnswer('give-cards', { wood: 1 })).toEqual({
      type: 'give-cards',
      cards: { wood: 1 },
    });
  });
});
