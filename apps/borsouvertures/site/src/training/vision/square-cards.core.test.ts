import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import type { TrainingCard } from '@/training/training-card.types';
import { isBishopMove, isDarkSquare, isKnightMove, measureGap } from './board-geometry.core';
import { listSquareCards } from './square-cards.core';

const EMPTY_BOARD_FEN = '4k3/8/8/8/8/8/8/4K3 w - - 0 1';

function getCard(cardId: string): TrainingCard {
  const card = listSquareCards().find((candidate) => candidate.cardId === cardId);
  if (card === undefined) throw new Error(`no card ${cardId}`);
  return card;
}

function listCardsOf(prefix: string): TrainingCard[] {
  return listSquareCards().filter(({ cardId }) => cardId.startsWith(prefix));
}

function readAnswerId(card: TrainingCard): string {
  const [step] = card.steps;
  if (step.kind !== 'choice') throw new Error(`${card.cardId} asks no choice`);
  return step.answerId;
}

function readPair(card: TrainingCard): [string, string] {
  const [departure = '', arrival = ''] = card.cardId.split('-').slice(-2);
  return [departure, arrival];
}

describe('listSquareCards', () => {
  it('asks every square from both sides, its colour, and one knight and one bishop move', () => {
    const cards = listSquareCards();
    expect(cards).toHaveLength(7 * 64);
    expect(new Set(cards.map(({ cardId }) => cardId)).size).toBe(7 * 64);
    expect(cards.every(({ steps }) => steps.length === 1)).toBe(true);
  });

  it('asks to tap a square on a board whose pieces are hidden', () => {
    expect(getCard('vision:tap-black-b6')).toEqual({
      cardId: 'vision:tap-black-b6',
      skill: 'vision',
      rating: 820,
      board: {
        fen: EMPTY_BOARD_FEN,
        orientation: 'black',
        introMoveUci: null,
        arePiecesHidden: true,
      },
      steps: [
        {
          kind: 'squares',
          prompt: { kind: 'key', key: 'drills.vision.tap.prompt', values: { square: 'b6' } },
          answerSquares: ['b6'],
          feedback: null,
        },
      ],
      explanation: {
        kind: 'key',
        key: 'drills.vision.square.explanation',
        values: { square: 'b6', file: 'b', rank: 6 },
      },
      sourceUrl: null,
    });
    expect(getCard('vision:tap-white-a1').rating).toBe(600);
  });

  it('asks where the knight stands, on a board chess.js accepts', () => {
    const card = getCard('vision:name-white-c6');
    const [step] = card.steps;
    expect({ ...card, steps: [] }).toEqual({
      cardId: 'vision:name-white-c6',
      skill: 'vision',
      rating: 720,
      board: {
        fen: '4k3/8/2N5/8/8/8/8/4K3 b - - 0 1',
        orientation: 'white',
        introMoveUci: null,
        arePiecesHidden: false,
      },
      steps: [],
      explanation: {
        kind: 'key',
        key: 'drills.vision.square.explanation',
        values: { square: 'c6', file: 'c', rank: 6 },
      },
      sourceUrl: null,
    });
    expect(step).toMatchObject({
      kind: 'choice',
      prompt: { kind: 'key', key: 'drills.vision.name.prompt' },
      answerId: 'c6',
      feedback: null,
    });
    expect(
      step.kind === 'choice' &&
        step.choices.toSorted((left, right) => left.id.localeCompare(right.id, 'en')),
    ).toEqual(
      ['c3', 'c6', 'f3', 'f6'].map((square) => ({
        id: square,
        label: { kind: 'content', text: { en: square, fr: square } },
      })),
    );
    expect(getCard('vision:name-black-e8').board).toMatchObject({
      fen: '4N1k1/8/8/8/8/8/8/6K1 b - - 0 1',
      orientation: 'black',
    });
    expect(getCard('vision:name-black-a1').rating).toBe(800);
    const boards = listCardsOf('vision:name').map(({ board }) => String(board?.fen));
    expect(boards.filter((fen) => new Chess(fen).fen() !== fen)).toEqual([]);
  });

  it('does not always put the right square in the same place', () => {
    const slots = listCardsOf('vision:name').map((card) => {
      const [step] = card.steps;
      return step.kind === 'choice' && step.choices.findIndex(({ id }) => id === step.answerId);
    });
    expect(new Set(slots)).toEqual(new Set([0, 1, 2, 3]));
  });

  it('asks the colour of a square with no board', () => {
    expect(getCard('vision:color-c2')).toEqual({
      cardId: 'vision:color-c2',
      skill: 'vision',
      rating: 780,
      board: null,
      steps: [
        {
          kind: 'choice',
          prompt: { kind: 'key', key: 'drills.vision.color.prompt', values: { square: 'c2' } },
          choices: [
            { id: 'light', label: { kind: 'key', key: 'drills.vision.color.light' } },
            { id: 'dark', label: { kind: 'key', key: 'drills.vision.color.dark' } },
          ],
          answerId: 'light',
          feedback: null,
        },
      ],
      explanation: {
        kind: 'key',
        key: 'drills.vision.color.explanation.light',
        values: { square: 'c2', letter: 'c', file: 3, rank: 2, total: 5 },
      },
      sourceUrl: null,
    });
    const cards = listCardsOf('vision:color');
    expect(cards.map(readAnswerId)).toEqual(
      cards.map(({ cardId }) => (isDarkSquare(cardId.slice(-2)) ? 'dark' : 'light')),
    );
    expect(cards.map(({ explanation }) => explanation)).toEqual(
      cards.map((card): unknown =>
        expect.objectContaining({ key: `drills.vision.color.explanation.${readAnswerId(card)}` }),
      ),
    );
  });

  it.each([
    { piece: 'knight', isMove: isKnightMove, rating: 860 },
    { piece: 'bishop', isMove: isBishopMove, rating: 900 },
  ])('asks whether a $piece can make a move, with both answers', ({ piece, isMove, rating }) => {
    const cards = listCardsOf(`vision:${piece}-move`);
    expect(cards).toHaveLength(64);
    expect(new Set(cards.map(readAnswerId))).toEqual(new Set(['yes', 'no']));
    for (const card of cards) {
      const [departure, arrival] = readPair(card);
      const gap = measureGap(departure, arrival);
      expect(card).toEqual({
        cardId: `vision:${piece}-move-${departure}-${arrival}`,
        skill: 'vision',
        rating: rating + gap.files * 20,
        board: null,
        steps: [
          {
            kind: 'choice',
            prompt: {
              kind: 'key',
              key: `drills.vision.${piece}-move.prompt`,
              values: { departure, arrival },
            },
            choices: [
              { id: 'yes', label: { kind: 'key', key: 'drills.vision.answer.yes' } },
              { id: 'no', label: { kind: 'key', key: 'drills.vision.answer.no' } },
            ],
            answerId: isMove(departure, arrival) ? 'yes' : 'no',
            feedback: null,
          },
        ],
        explanation: { kind: 'key', key: `drills.vision.${piece}-move.explanation`, values: gap },
        sourceUrl: null,
      });
    }
  });

  it('never asks an impossible move that is too easy to refuse', () => {
    const refusedKnightGaps = listCardsOf('vision:knight-move')
      .filter((card) => readAnswerId(card) === 'no')
      .map((card) => measureGap(...readPair(card)));
    const longest = refusedKnightGaps.map(({ files, ranks }) => Math.max(files, ranks));
    expect(Math.max(...longest)).toBe(3);
    expect(Math.min(...longest)).toBeGreaterThan(0);
    const refusedBishopGaps = listCardsOf('vision:bishop-move')
      .filter((card) => readAnswerId(card) === 'no')
      .map((card) => measureGap(...readPair(card)));
    expect(refusedBishopGaps.filter(({ files, ranks }) => files * ranks === 0)).toEqual([]);
    expect(Math.max(...refusedBishopGaps.map(({ files }) => files))).toBeGreaterThan(3);
  });

  it('keeps the same cards for good', () => {
    const cardIds = listSquareCards().map(({ cardId }) => cardId);
    expect(cardIds).toEqual(listSquareCards().map(({ cardId }) => cardId));
    expect(
      ['vision:knight-move-a1', 'vision:knight-move-e4', 'vision:bishop-move-a1'].map((prefix) =>
        cardIds.find((cardId) => cardId.startsWith(prefix)),
      ),
    ).toMatchInlineSnapshot(`
      [
        "vision:knight-move-a1-a2",
        "vision:knight-move-e4-c5",
        "vision:bishop-move-a1-b4",
      ]
    `);
  });
});
