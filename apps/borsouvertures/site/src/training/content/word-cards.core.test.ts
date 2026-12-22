import { describe, expect, it } from 'vitest';
import { buildWordCards } from './word-cards.core';
import { buildOrderedChoices } from './written-choice.core';
import type { WordEntry } from './written-content.types';

const FEN = '4k3/8/8/8/3P4/8/8/4K3 w - - 0 1';

function buildWord(id: string, overrides: Partial<WordEntry> = {}): WordEntry {
  return {
    id,
    rating: 1100,
    term: { en: `${id} term`, fr: `${id} terme` },
    definition: { en: `${id} meaning`, fr: `${id} sens` },
    example: null,
    distractorIds: ['pin', 'fork', 'skewer'],
    ...overrides,
  };
}

function listChoiceIds(card: ReturnType<typeof buildWordCards>[number] | undefined): string[] {
  const step = card?.steps[0];
  return step?.kind === 'choice' ? step.choices.map((choice) => choice.id) : [];
}

function buildWords(): WordEntry[] {
  return [
    buildWord('tempo', { example: { fen: FEN, orientation: 'white', highlight: ['d4'] } }),
    buildWord('pin', { example: { fen: FEN, orientation: 'white' } }),
    buildWord('fork'),
    buildWord('skewer'),
    buildWord('battery'),
  ];
}

// @FollowsBlueprint test-pure-unit
describe('buildWordCards', () => {
  it('asks the word from its meaning, with the board of its example', () => {
    const [card] = buildWordCards(buildWords());
    expect(card).toEqual({
      cardId: 'word:tempo',
      skill: 'words',
      rating: 1100,
      board: {
        fen: FEN,
        orientation: 'white',
        introMoveUci: null,
        arePiecesHidden: false,
        highlightSquares: ['d4'],
      },
      steps: [
        {
          kind: 'choice',
          prompt: { kind: 'content', text: { en: 'tempo meaning', fr: 'tempo sens' } },
          choices: buildOrderedChoices(
            ['tempo', 'pin', 'fork', 'skewer'].map((id) => ({
              id,
              text: { en: `${id} term`, fr: `${id} terme` },
            })),
            'tempo',
          ),
          answerId: 'tempo',
          feedback: null,
        },
      ],
      explanation: null,
      sourceUrl: null,
    });
  });

  it('asks the meaning from the word, without a board', () => {
    const [, card] = buildWordCards(buildWords());
    expect(card).toEqual({
      cardId: 'word:tempo-meaning',
      skill: 'words',
      rating: 1100,
      board: null,
      steps: [
        {
          kind: 'choice',
          prompt: { kind: 'content', text: { en: 'tempo term', fr: 'tempo terme' } },
          choices: buildOrderedChoices(
            ['tempo', 'pin', 'fork', 'skewer'].map((id) => ({
              id,
              text: { en: `${id} meaning`, fr: `${id} sens` },
            })),
            'tempo-meaning',
          ),
          answerId: 'tempo',
          feedback: null,
        },
      ],
      explanation: null,
      sourceUrl: null,
    });
  });

  it('offers the word and its three written distractors only', () => {
    const [card] = buildWordCards(buildWords());
    expect(listChoiceIds(card).toSorted()).toEqual(['fork', 'pin', 'skewer', 'tempo']);
  });

  it('shows no board for a word that cannot be drawn', () => {
    const cards = buildWordCards([buildWord('pin')]);
    expect(cards.map((card) => card.board)).toEqual([null, null]);
  });

  it('names no square when the example highlights none', () => {
    const card = buildWordCards(buildWords()).find(({ cardId }) => cardId === 'word:pin');
    expect(card?.board?.highlightSquares).toEqual([]);
  });
});
