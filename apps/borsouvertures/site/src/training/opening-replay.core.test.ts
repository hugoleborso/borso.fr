import { describe, expect, it } from 'vitest';
import { STARTING_FEN } from '@/decks/line-stepper.utils';
import { selectLandedStep, selectReplayView } from './opening-replay.core';
import { buildTrainingCard } from './training-machine.test-utils';
import type { TrainingSnapshot } from './training-machine.types';
import { INITIAL_SNAPSHOT } from './training-snapshot.core';

const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const CARD_FEN = 'the position of the card';

function ask(overrides: Partial<TrainingSnapshot> = {}): TrainingSnapshot {
  const card = buildTrainingCard('opening', {
    board: {
      fen: AFTER_E4,
      orientation: 'white',
      introMoveUci: 'c7c5',
      arePiecesHidden: false,
      movesFromStartUci: ['e2e4', 'c7c5'],
    },
  });
  return { ...INITIAL_SNAPSHOT, phase: 'asking', askNumber: 3, card, fen: CARD_FEN, ...overrides };
}

// @FollowsBlueprint test-pure-unit
describe('selectReplayView', () => {
  it('has no arrows on a card with no moves from the start, nor without a card', () => {
    const plain = { fen: CARD_FEN, leadingSquares: [], arrows: null };
    expect(selectReplayView(ask({ card: buildTrainingCard('plan') }), null)).toEqual(plain);
    expect(
      selectReplayView(ask({ card: buildTrainingCard('word', { board: null }) }), null),
    ).toEqual(plain);
    expect(selectReplayView(ask({ card: null }), null)).toEqual(plain);
  });

  it('opens on the position of the card, and waits for its last move to land', () => {
    expect(selectReplayView(ask({ isBoardMoving: true }), null)).toEqual({
      fen: CARD_FEN,
      leadingSquares: [],
      arrows: { previousPosition: null, nextPosition: null, isLastMoveLanding: false },
    });
    expect(selectReplayView(ask(), null)).toEqual({
      fen: CARD_FEN,
      leadingSquares: ['c7', 'c5'],
      arrows: { previousPosition: null, nextPosition: null, isLastMoveLanding: true },
    });
    expect(selectReplayView(ask(), selectLandedStep(ask()))).toEqual({
      fen: CARD_FEN,
      leadingSquares: ['c7', 'c5'],
      arrows: { previousPosition: 1, nextPosition: null, isLastMoveLanding: false },
    });
  });

  it('goes back to the start of the game, with the move that led to each position', () => {
    expect(selectReplayView(ask(), { askNumber: 3, position: 1 })).toEqual({
      fen: AFTER_E4,
      leadingSquares: ['e2', 'e4'],
      arrows: { previousPosition: 0, nextPosition: 2, isLastMoveLanding: false },
    });
    expect(selectReplayView(ask(), { askNumber: 3, position: 0 })).toEqual({
      fen: STARTING_FEN,
      leadingSquares: [],
      arrows: { previousPosition: null, nextPosition: 1, isLastMoveLanding: false },
    });
  });

  it('shows the position of the card, without arrows, once answered from any step', () => {
    expect(selectReplayView(ask({ phase: 'answered' }), { askNumber: 3, position: 0 })).toEqual({
      fen: CARD_FEN,
      leadingSquares: ['c7', 'c5'],
      arrows: null,
    });
  });

  it('forgets the step of the question before', () => {
    expect(selectReplayView(ask(), { askNumber: 2, position: 0 })).toEqual(
      selectReplayView(ask(), null),
    );
  });
});

describe('selectLandedStep', () => {
  it('is the last move of the card of this question', () => {
    expect(selectLandedStep(ask())).toEqual({ askNumber: 3, position: 2 });
  });

  it('is the start of a card with no moves from the start, and of no card', () => {
    const start = { askNumber: 3, position: 0 };
    expect(selectLandedStep(ask({ card: buildTrainingCard('plan') }))).toEqual(start);
    expect(selectLandedStep(ask({ card: buildTrainingCard('word', { board: null }) }))).toEqual(
      start,
    );
    expect(selectLandedStep(ask({ card: null }))).toEqual(start);
  });
});
