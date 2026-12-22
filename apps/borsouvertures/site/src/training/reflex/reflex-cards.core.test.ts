import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../puzzles/puzzle-document.core';
import { buildCountChoices, buildReflexCards } from './reflex-cards.core';
import type { ReflexPosition } from './reflex-position.core';

const PUZZLE: Puzzle = {
  puzzleId: 'pPWaQ',
  fen: '5rk1/1p3ppp/pq3b2/8/8/1P1Q1N2/P4PPP/3R2K1 w - - 2 27',
  movesUci: ['d3d6', 'f8d8'],
  rating: 1460,
  theme: 'fork',
};
const POSITION: ReflexPosition = {
  puzzleId: 'pPWaQ',
  checksSan: ['Ne7+', 'Qh5+'],
  capturesSan: [],
  squaresInDanger: ['b2'],
};

function listChoiceIds(count: number, seed: string): string[] {
  return buildCountChoices(count, seed).map((choice) => choice.id);
}

// @FollowsBlueprint test-pure-unit
describe('buildCountChoices', () => {
  it('moves the right answer among four consecutive counts with the seed', () => {
    expect(listChoiceIds(4, 'd')).toEqual(['4', '5', '6', '7']);
    expect(listChoiceIds(4, 'e')).toEqual(['3', '4', '5', '6']);
    expect(listChoiceIds(4, 'f')).toEqual(['2', '3', '4', '5']);
    expect(listChoiceIds(4, 'g')).toEqual(['1', '2', '3', '4']);
    expect(listChoiceIds(4, 'ee')).toEqual(['2', '3', '4', '5']);
  });

  it('never offers less than zero', () => {
    expect(listChoiceIds(1, 'g')).toEqual(['0', '1', '2', '3']);
  });

  it('labels a choice with its count in both languages', () => {
    expect(buildCountChoices(0, 'd')[0]).toEqual({
      id: '0',
      label: { kind: 'content', text: { en: '0', fr: '0' } },
    });
  });
});

describe('buildReflexCards', () => {
  it('asks the three counts, then the move', () => {
    const [card, ...others] = buildReflexCards(
      [{ ...PUZZLE, puzzleId: 'other' }, PUZZLE],
      [POSITION],
    );
    expect(others).toEqual([]);
    expect(card).toEqual({
      cardId: 'reflex:pPWaQ',
      skill: 'reflex',
      rating: 1460,
      board: {
        fen: PUZZLE.fen,
        orientation: 'black',
        introMoveUci: 'd3d6',
        arePiecesHidden: false,
      },
      steps: [
        {
          kind: 'choice',
          prompt: {
            kind: 'key',
            key: 'puzzles.reflex.checks.prompt',
            spokenKey: 'puzzles.reflex.checks.spoken-prompt',
          },
          choices: buildCountChoices(2, 'pPWaQchecks'),
          answerId: '2',
          feedback: {
            kind: 'key',
            key: 'puzzles.reflex.checks.found',
            values: { found: { en: 'Ne7+, Qh5+', fr: 'Ce7+, Dh5+' } },
          },
        },
        {
          kind: 'choice',
          prompt: {
            kind: 'key',
            key: 'puzzles.reflex.captures.prompt',
            spokenKey: 'puzzles.reflex.captures.spoken-prompt',
          },
          choices: buildCountChoices(0, 'pPWaQcaptures'),
          answerId: '0',
          feedback: { kind: 'key', key: 'puzzles.reflex.captures.none' },
        },
        {
          kind: 'choice',
          prompt: {
            kind: 'key',
            key: 'puzzles.reflex.danger.prompt',
            spokenKey: 'puzzles.reflex.danger.spoken-prompt',
          },
          choices: buildCountChoices(1, 'pPWaQdanger'),
          answerId: '1',
          feedback: {
            kind: 'key',
            key: 'puzzles.reflex.danger.found',
            values: { found: { en: 'b2', fr: 'b2' } },
          },
        },
        {
          kind: 'moves',
          prompt: { kind: 'key', key: 'puzzles.reflex.play' },
          solutionUci: ['f8d8'],
          acceptedFirstMovesUci: ['f8d8'],
          feedback: null,
        },
      ],
      explanation: { kind: 'key', key: 'puzzles.theme.fork' },
      sourceUrl: 'https://lichess.org/training/pPWaQ',
    });
  });
});
