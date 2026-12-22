import { describe, expect, it } from 'vitest';
import { buildStrategyCard } from './strategy-cards.core';
import { buildOrderedChoices } from './written-choice.core';
import type { CataloguePlan, StrategyEntry } from './written-content.types';

const WHITE_FEN = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1';

function buildText(text: string) {
  return { en: text, fr: `${text} fr` };
}

const OFFERED_PLANS = ['king', 'push', 'wait'].map((id) => ({ id, text: buildText(`Aim ${id}`) }));
const CATALOGUE: CataloguePlan[] = [
  { id: 'trade', label: buildText('Aim trade') },
  ...OFFERED_PLANS.map(({ id, text }) => ({ id, label: text })),
];

function buildEntry(overrides: Partial<StrategyEntry> = {}): StrategyEntry {
  return {
    id: 'push',
    fen: WHITE_FEN,
    rating: 1300,
    question: buildText('What is the plan?'),
    plans: [
      { id: 'push', moveUci: 'e2e4' },
      { id: 'king', moveUci: 'e1d2' },
      { id: 'wait', moveUci: 'e1d1' },
    ],
    planAnswerId: 'king',
    reasons: [
      { id: 'space', text: buildText('Space') },
      { id: 'help', text: buildText('Help') },
      { id: 'time', text: buildText('Time') },
    ],
    reasonAnswerId: 'help',
    planFeedback: buildText('The king leads.'),
    explanation: buildText('The king walks before the pawn.'),
    ...overrides,
  };
}

function content(text: string) {
  return { kind: 'content', text: buildText(text) };
}

// @FollowsBlueprint test-pure-unit
describe('buildStrategyCard', () => {
  it('asks the plan by its catalogue label, then why, and explains after the second answer', () => {
    const entry = buildEntry();
    const card = buildStrategyCard(entry, CATALOGUE);
    expect(card).toEqual({
      cardId: 'strategy:push',
      skill: 'strategy',
      rating: 1300,
      board: { fen: WHITE_FEN, orientation: 'white', introMoveUci: null, arePiecesHidden: false },
      steps: [
        {
          kind: 'choice',
          prompt: content('What is the plan?'),
          choices: buildOrderedChoices(OFFERED_PLANS, 'plans-push'),
          answerId: 'king',
          feedback: content('The king leads.'),
        },
        {
          kind: 'choice',
          prompt: { kind: 'key', key: 'written.strategy.why' },
          choices: buildOrderedChoices(entry.reasons, 'reasons-push'),
          answerId: 'help',
          feedback: null,
        },
      ],
      explanation: content('The king walks before the pawn.'),
      sourceUrl: null,
      startingMoveUci: 'e1d2',
    });
  });

  it('turns the board to black when black is to move', () => {
    const card = buildStrategyCard(
      buildEntry({ fen: '4k3/4p3/8/8/8/8/8/4K3 b - - 0 1' }),
      CATALOGUE,
    );
    expect(card.board?.orientation).toBe('black');
  });

  it('starts no plan when the right one is not offered', () => {
    const card = buildStrategyCard(buildEntry({ planAnswerId: 'trade' }), CATALOGUE);
    expect(card.startingMoveUci).toBeUndefined();
  });

  it('links the source of a position that has one', () => {
    const card = buildStrategyCard(buildEntry({ source: 'https://example.com/game' }), CATALOGUE);
    expect(card.sourceUrl).toBe('https://example.com/game');
  });
});
