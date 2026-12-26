import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { parseCardId } from '@domain/review-event.core';
import { buildOpening, readShippedOpenings } from '@/openings-lookup/openings.test-utils';
import type { StepHiddenMoves, TrainingCard } from '@/training/training-card.types';
import { listBlindfoldCards } from './blindfold-cards.core';
import { buildBlindfoldLines, countHiddenMoves } from './blindfold-lines.core';

function countCardsByDrill(cards: readonly TrainingCard[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const { cardId } of cards) {
    const drill = cardId.replace('vision:blindfold-', '').replace(/-[^-]+$/, '');
    counts[drill] = (counts[drill] ?? 0) + 1;
  }
  return counts;
}

function readHiddenMoves(card: TrainingCard): StepHiddenMoves {
  const [step] = card.steps;
  if (step.kind === 'moves' || step.hiddenMoves === undefined) {
    throw new TypeError('a blindfold question gives moves to imagine');
  }
  return step.hiddenMoves;
}

function playPrompt(card: TrainingCard): Chess {
  const game = new Chess(card.board?.fen);
  const moves = readHiddenMoves(card).text.en.replaceAll(/\d+\.+\s/g, '');
  for (const san of moves.split(' ')) game.move(san);
  return game;
}

const LOWEST_RATING_BY_DRILL = [
  ['check', 1000],
  ['no-check', 1000],
  ['capture', 1350],
  ['find-move', 1400],
] as const;

const FILLED_CAPTURES = [
  'vision:blindfold-capture-1demnp',
  'vision:blindfold-capture-1jio7n',
  'vision:blindfold-capture-1k791x',
  'vision:blindfold-capture-1ms3sd',
  'vision:blindfold-capture-1nhm8j',
  'vision:blindfold-capture-1qhtgp',
];

describe('listBlindfoldCards', () => {
  it('asks nothing when the book could not load', () => {
    expect(listBlindfoldCards([])).toEqual([]);
  });

  it('builds the whole card of a line', () => {
    const openings = [buildOpening('Alpha', [['Alpha', 'e4 e5 Nf3 Nc6 Bc4 Bc5']])];
    const [line] = buildBlindfoldLines(openings).whole;
    if (line === undefined) throw new Error('the line is long enough');
    const cards = listBlindfoldCards(openings);
    const positions = cards.map((card) => playPrompt(card).fen());
    expect(cards.map(({ cardId }) => cardId)).toEqual([
      `vision:blindfold-no-check-${line.identity.toString(36)}`,
      `vision:blindfold-capture-${line.identity.toString(36)}`,
    ]);
    expect(cards[0]).toMatchObject({
      skill: 'vision',
      rating: 1000 + (countHiddenMoves(line) - 1) * 250,
      board: { orientation: 'white', introMoveUci: null, arePiecesHidden: false },
      explanation: { key: 'drills.vision.blindfold.check.explanation-no' },
      sourceUrl: null,
    });
    expect(positions[0]).toBe(
      'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    );
  });

  it('asks four kinds of question on the shipped book, under ids the review log accepts', () => {
    const cards = listBlindfoldCards(readShippedOpenings());
    expect(countCardsByDrill(cards)).toMatchInlineSnapshot(`
      {
        "capture": 26,
        "check": 24,
        "find-move": 28,
        "no-check": 24,
      }
    `);
    expect(new Set(cards.map(({ cardId }) => cardId)).size).toBe(cards.length);
    expect(cards.filter(({ cardId }) => parseCardId(cardId)?.kind !== 'vision')).toEqual([]);
  });

  it('never takes one line for both a check question and a move to find', () => {
    const cards = listBlindfoldCards(readShippedOpenings());
    const listLineIds = (prefix: string) =>
      cards
        .filter(({ cardId }) => cardId.startsWith(prefix))
        .map(({ cardId }) => cardId.slice(prefix.length));
    const checkLineIds = new Set(listLineIds('vision:blindfold-check-'));
    expect(
      listLineIds('vision:blindfold-find-move-').filter((lineId) => checkLineIds.has(lineId)),
    ).toEqual([]);
  });

  it('asks whether there is a check only after a piece has moved', () => {
    const cards = listBlindfoldCards([buildOpening('Alpha', [['Alpha', 'e4 e5 Nf3 Nc6 Bc4 h6']])]);
    expect(Object.keys(countCardsByDrill(cards))).toEqual(['capture']);
  });

  it.each(LOWEST_RATING_BY_DRILL)(
    'rates the %s questions from %i, by hidden moves',
    (drill, lowest) => {
      const cards = listBlindfoldCards(readShippedOpenings()).filter((card) =>
        card.cardId.startsWith(`vision:blindfold-${drill}-`),
      );
      expect(new Set(cards.map(({ rating }) => rating))).toEqual(
        new Set([lowest, lowest + 250, lowest + 500]),
      );
    },
  );

  it('answers each check question as chess.js does after the moves of the prompt', () => {
    const cards = listBlindfoldCards(readShippedOpenings());
    const answers = cards
      .filter(({ cardId }) => /blindfold-(?:no-)?check-/.test(cardId))
      .map((card) => {
        const [step] = card.steps;
        return {
          isExpectedYes: card.cardId.startsWith('vision:blindfold-check'),
          isYes: step.kind === 'choice' && step.answerId === 'yes',
          isInCheck: playPrompt(card).inCheck(),
        };
      });
    expect(
      answers.filter(
        ({ isExpectedYes, isYes, isInCheck }) => isYes !== isInCheck || isYes !== isExpectedYes,
      ),
    ).toEqual([]);
  });

  it('fills each drill with the next lines, past the ones whose moves write the answer', () => {
    const captures = listBlindfoldCards(readShippedOpenings())
      .map(({ cardId }) => cardId)
      .filter((cardId) => cardId.startsWith('vision:blindfold-capture-'));
    expect(captures.slice(-6)).toEqual(FILLED_CAPTURES);
  });

  it('gives the board the moves it writes, then the checking move it asks for', () => {
    const cards = listBlindfoldCards(readShippedOpenings());
    const isWrong = cards.filter((card) => {
      const game = playPrompt(card);
      const [step] = card.steps;
      const isMoveAsked = card.cardId.startsWith('vision:blindfold-find-move-');
      if (isMoveAsked && step.kind === 'choice') game.move(step.answerId);
      const board = new Chess(card.board?.fen);
      for (const uci of readHiddenMoves(card).playedAfterAnswerUci) board.move(uci);
      return board.fen() !== game.fen();
    });
    expect(isWrong).toEqual([]);
  });

  it('asks a checking move that chess.js can play', () => {
    const cards = listBlindfoldCards(readShippedOpenings()).filter(({ cardId }) =>
      cardId.startsWith('vision:blindfold-find-move-'),
    );
    const checks = cards.map((card) => {
      const [step] = card.steps;
      const game = playPrompt(card);
      if (step.kind === 'choice') game.move(step.answerId);
      return game.inCheck();
    });
    expect(checks).not.toContain(false);
  });
});
