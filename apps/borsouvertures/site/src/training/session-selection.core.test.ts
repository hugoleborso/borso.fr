import { describe, expect, it } from 'vitest';
import type { CardState } from '@/review/scheduler.core';
import {
  listCardsOfGame,
  mergeTrainingSources,
  selectSessionCards,
  SESSION_LENGTH_BY_SKILL,
  type SessionSelectionInput,
  SKILLS,
} from './session-selection.core';
import { buildTrainingCard } from './training-machine.test-utils';

function buildState(cardId: string, dueAt: string | null): [string, CardState] {
  return [cardId, { cardId, dueAt, stability: 1, difficulty: 1, lapses: 0 }];
}

function selectIds(overrides: Partial<SessionSelectionInput>): string[] {
  return selectSessionCards({
    cards: [],
    states: new Map(),
    rating: 1200,
    today: '2026-01-10',
    utcOffsetMinutes: 0,
    count: 3,
    seed: 'seed',
    ...overrides,
  }).map((card) => card.cardId);
}

// @FollowsBlueprint test-pure-unit
describe('selectSessionCards', () => {
  it('puts the due cards first, then the unseen ones, then the seen ones closest to their day', () => {
    const cards = ['later', 'new', 'due-today', 'soon', 'due-first', 'due-same'].map((subject) =>
      buildTrainingCard(subject),
    );
    const states = new Map([
      buildState('tactic:later', '2026-02-10T10:00:00.000Z'),
      buildState('tactic:soon', '2026-01-11T10:00:00.000Z'),
      buildState('tactic:due-today', '2026-01-10T23:00:00.000Z'),
      buildState('tactic:due-same', '2026-01-08T10:00:00.000Z'),
      buildState('tactic:due-first', '2026-01-08T10:00:00.000Z'),
    ]);
    expect(selectIds({ cards, states, count: 6 })).toEqual([
      'tactic:due-first',
      'tactic:due-same',
      'tactic:due-today',
      'tactic:new',
      'tactic:soon',
      'tactic:later',
    ]);
    expect(selectIds({ cards, states, count: 2 })).toEqual(['tactic:due-first', 'tactic:due-same']);
  });

  it('reads the due day where the reader is', () => {
    const cards = [buildTrainingCard('new'), buildTrainingCard('late')];
    const states = new Map([buildState('tactic:late', '2026-01-10T23:30:00.000Z')]);
    expect(selectIds({ cards, states, count: 1 })).toEqual(['tactic:late']);
    expect(selectIds({ cards, states, count: 1, utcOffsetMinutes: 60 })).toEqual(['tactic:new']);
  });

  it('counts a card with no due day as unseen', () => {
    const cards = [buildTrainingCard('one')];
    const states = new Map([buildState('tactic:one', null)]);
    expect(selectIds({ cards, states })).toEqual(['tactic:one']);
  });

  it('draws the unseen cards among the five times as many nearest to 147 points under the reader', () => {
    const cards = Array.from({ length: 41 }, (_, index) =>
      buildTrainingCard(`card-${String(index)}`, { rating: 1053 + (index - 20) * 10 }),
    );
    const nearest = new Set(
      Array.from({ length: 5 }, (_, index) => `tactic:card-${String(index + 18)}`),
    );
    const drawn = new Set(
      Array.from({ length: 60 }, (_, index) =>
        selectIds({ cards, count: 1, seed: `seed-${String(index)}` }),
      ).flat(),
    );
    expect(drawn).toEqual(nearest);
  });
});

describe('the skills', () => {
  it('are nine, each with its session length', () => {
    expect(SKILLS.map((skill) => [skill, SESSION_LENGTH_BY_SKILL[skill]])).toEqual([
      ['tactics', 8],
      ['endgames', 6],
      ['openings', 10],
      ['patterns', 8],
      ['strategy', 5],
      ['words', 10],
      ['vision', 12],
      ['reflex', 5],
      ['blunders', 5],
    ]);
  });
});

describe('listCardsOfGame', () => {
  it('keeps every card without a game, and the blunders of one game with it', () => {
    const cards = ['blunder:abc-12', 'blunder:abcd-3', 'tactic:abc-1'].map((cardId) =>
      buildTrainingCard('any', { cardId }),
    );
    expect(listCardsOfGame(cards, null)).toBe(cards);
    expect(listCardsOfGame(cards, 'abc').map((card) => card.cardId)).toEqual(['blunder:abc-12']);
  });
});

describe('mergeTrainingSources', () => {
  it('lists the cards of each source', () => {
    const one = buildTrainingCard('one');
    const two = buildTrainingCard('two');
    const merged = mergeTrainingSources([{ listCards: () => [one] }, { listCards: () => [two] }]);
    expect(merged.listCards()).toEqual([one, two]);
  });
});
