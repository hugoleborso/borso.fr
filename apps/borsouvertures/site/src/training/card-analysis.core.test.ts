import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  type AnalysedCard,
  isAnalysisChanged,
  LONGEST_SHOWN_LINE,
  playAnalysisMove,
  restoreAnalysisLine,
  selectAnalysedCard,
  selectAnalysisView,
} from './card-analysis.core';
import type { TrainingCard } from './training-card.types';
import {
  buildChoiceStep,
  buildMovesStep,
  buildTrainingCard,
  ROOKS_ASKED,
  ROOKS_BEFORE_INTRO,
} from './training-machine.test-utils';
import type { TrainingSnapshot } from './training-machine.types';
import { INITIAL_SNAPSHOT } from './training-snapshot.core';

const SOLUTION = ['e2e8', 'a8e8', 'e1e8'];
const AFTER_WRONG_MOVE = 'r5k1/5ppp/8/8/8/6P1/4RP1P/4R1K1 b - - 0 2';
const KING_WALK = ['g1f1', 'g8f8', 'f1g1', 'f8g8', 'g1f1', 'g8f8', 'f1g1', 'f8g8', 'g1f1', 'g8f8'];

function buildCard(overrides: Partial<TrainingCard> = {}): TrainingCard {
  return buildTrainingCard('rooks', { steps: [buildMovesStep()], ...overrides });
}

function answer(
  playedMovesUci: readonly string[],
  overrides: Partial<TrainingSnapshot> = {},
): TrainingSnapshot {
  return { ...INITIAL_SNAPSHOT, cardOutcome: 'missed', playedMovesUci, ...overrides };
}

function analyse(playedMovesUci: readonly string[]): AnalysedCard {
  const analysedCard = selectAnalysedCard(buildCard(), answer(playedMovesUci));
  if (analysedCard === null) throw new Error('the card is not analysed');
  return analysedCard;
}

function listLineIds(playedMovesUci: readonly string[]): string[] {
  return analyse(playedMovesUci).lines.map(({ id }) => id);
}

function readJson(path: string): string {
  return readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../..', path), 'utf8');
}

function readShownPositions(moveCount: number, position: number): number[] {
  const analysis = { movesUci: KING_WALK.slice(0, moveCount), position };
  return selectAnalysisView(analyse([]), analysis).shownMoves.map((move) => move.position);
}

// @FollowsBlueprint test-pure-unit
describe('selectAnalysedCard', () => {
  it('takes an answered card that asked for moves, right or wrong', () => {
    expect(selectAnalysedCard(buildCard(), answer(['g2g3']))).toEqual({
      questionFen: ROOKS_ASKED,
      orientation: 'white',
      introMovesUci: [],
      lines: [
        { id: 'played', movesUci: ['g2g3'] },
        { id: 'solution', movesUci: SOLUTION },
      ],
      openingPosition: 1,
    });
    expect(
      selectAnalysedCard(buildCard(), answer(SOLUTION, { cardOutcome: 'recalled' })),
    ).not.toBeNull();
  });

  it('starts from the question, after the move that led to it', () => {
    const board = {
      fen: ROOKS_BEFORE_INTRO,
      orientation: 'white',
      introMoveUci: 'b8a8',
      arePiecesHidden: false,
    } as const;
    expect(selectAnalysedCard(buildCard({ board }), answer([]))).toMatchObject({
      questionFen: ROOKS_ASKED,
      introMovesUci: ['b8a8'],
    });
  });

  it('takes the moves of a card that asked something else first', () => {
    const card = buildCard({ steps: [buildChoiceStep(), buildMovesStep()] });
    expect(selectAnalysedCard(card, answer([]))?.lines).toEqual([
      { id: 'solution', movesUci: SOLUTION },
    ]);
  });

  it('takes the last moves asked of a card that asked for moves twice', () => {
    const firstStep = buildMovesStep({ solutionUci: ['g2g3'] });
    const card = buildCard({ steps: [firstStep, buildMovesStep()] });
    expect(selectAnalysedCard(card, answer([]))?.lines).toEqual([
      { id: 'solution', movesUci: SOLUTION },
    ]);
  });

  it('refuses a card not answered yet, one that asked for no move and one without a board', () => {
    expect(selectAnalysedCard(buildCard(), answer([], { cardOutcome: null }))).toBeNull();
    expect(selectAnalysedCard(buildCard({ steps: [buildChoiceStep()] }), answer([]))).toBeNull();
    expect(selectAnalysedCard(buildCard({ board: null }), answer([]))).toBeNull();
  });

  it('has one line when he played nothing or exactly the solution', () => {
    expect(listLineIds([])).toEqual(['solution']);
    expect(listLineIds(SOLUTION)).toEqual(['solution']);
    expect(listLineIds(SOLUTION.slice(0, 2))).toEqual(['played', 'solution']);
  });

  it('opens after his last move, a reply not counted, or on the question', () => {
    expect(analyse([]).openingPosition).toBe(0);
    expect(analyse(['e2e8', 'a8e8']).openingPosition).toBe(1);
    expect(analyse(['e2e8', 'a8e8', 'g2g3']).openingPosition).toBe(3);
  });
});

describe('an idea on the board', () => {
  const analysis = { movesUci: SOLUTION, position: 0 };

  it('steps to the next move of the line when he plays it', () => {
    expect(playAnalysisMove(ROOKS_ASKED, analysis, 'e2e8')).toEqual({
      movesUci: SOLUTION,
      position: 1,
    });
  });

  it('replaces what followed with any other move, of either side', () => {
    expect(playAnalysisMove(ROOKS_ASKED, analysis, 'g2g3')).toEqual({
      movesUci: ['g2g3'],
      position: 1,
    });
    const afterWrongMove = { movesUci: ['g2g3', 'g8f8'], position: 1 };
    expect(playAnalysisMove(AFTER_WRONG_MOVE, afterWrongMove, 'a8b8')).toEqual({
      movesUci: ['g2g3', 'a8b8'],
      position: 2,
    });
  });

  it('refuses a move the position does not allow', () => {
    expect(playAnalysisMove(ROOKS_ASKED, analysis, 'a8b8')).toBeNull();
  });

  it('is undone by the line as it was, on the question', () => {
    const line = { id: 'solution', movesUci: SOLUTION } as const;
    expect(isAnalysisChanged({ movesUci: SOLUTION, position: 2 }, line)).toBe(false);
    expect(isAnalysisChanged({ movesUci: ['g2g3'], position: 1 }, line)).toBe(true);
    expect(restoreAnalysisLine(line)).toEqual({ movesUci: SOLUTION, position: 0 });
  });
});

describe('selectAnalysisView', () => {
  it('shows the position, the move that led to it and the moves in both notations', () => {
    const view = selectAnalysisView(analyse(['g2g3']), { movesUci: SOLUTION, position: 2 });
    expect(view).toEqual({
      fen: '4r1k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 3',
      leadingSquares: ['a8', 'e8'],
      shownMoves: [
        { position: 1, notation: { en: 'Re8+', fr: 'Te8+' }, isCurrent: false },
        { position: 2, notation: { en: 'Rxe8', fr: 'Txe8' }, isCurrent: true },
        { position: 3, notation: { en: 'Rxe8#', fr: 'Txe8#' }, isCurrent: false },
      ],
    });
  });

  it('shows on the question the move that led to it, when there is one', () => {
    const atStart = { movesUci: SOLUTION, position: 0 };
    expect(selectAnalysisView(analyse([]), atStart)).toMatchObject({
      fen: ROOKS_ASKED,
      leadingSquares: [],
    });
    const afterIntro = { ...analyse([]), introMovesUci: ['b8a8'] };
    expect(selectAnalysisView(afterIntro, atStart).leadingSquares).toEqual(['b8', 'a8']);
  });

  it('shows the moves around the current one in a long line', () => {
    expect(readShownPositions(LONGEST_SHOWN_LINE, 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(readShownPositions(10, 0)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(readShownPositions(10, 5)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    expect(readShownPositions(10, 10)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('shows every shipped solution whole', () => {
    const puzzleLines = ['tactics', 'endgames', 'reflex'].flatMap((name) => {
      const document: { puzzles: string[] } = JSON.parse(
        readJson(`site/public/training/puzzles/${name}.json`),
      );
      return document.puzzles.map((puzzle) => String(puzzle.split(',')[2]).split(' ').length - 1);
    });
    const lessonLines = [
      ...readJson('content/training/endgames.json').matchAll(/"solutionUci": \[([^\]]*)\]/g),
    ].map((match) => String(match[1]).split(',').length);
    expect(puzzleLines.length * lessonLines.length).toBeGreaterThan(0);
    expect(Math.max(...puzzleLines, ...lessonLines)).toBeLessThanOrEqual(LONGEST_SHOWN_LINE);
  });
});
