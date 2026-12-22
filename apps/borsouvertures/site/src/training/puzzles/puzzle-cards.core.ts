import { buildTrainingCardId, type TrainingCardKind } from '@domain/review-event.core';
import type { Side } from '@/state/persistedState.utils';
import type {
  MovesStep,
  Skill,
  TextRef,
  TrainingBoard,
  TrainingCard,
} from '../training-card.types';
import type { Puzzle } from './puzzle-document.core';

export type PuzzleSkill = Extract<Skill, 'tactics' | 'endgames'>;

const PUZZLE_URL_PREFIX = 'https://lichess.org/training/';
const BLACK_MOVES_FIRST = ' b ';

const CARD_KIND_BY_SKILL: Record<PuzzleSkill, TrainingCardKind> = {
  tactics: 'tactic',
  endgames: 'endgame',
};

export function selectReaderSide(puzzle: Puzzle): Side {
  return puzzle.fen.includes(BLACK_MOVES_FIRST) ? 'white' : 'black';
}

export function buildPuzzleBoard(puzzle: Puzzle): TrainingBoard {
  return {
    fen: puzzle.fen,
    orientation: selectReaderSide(puzzle),
    introMoveUci: String(puzzle.movesUci[0]),
    arePiecesHidden: false,
  };
}

export function buildSolutionStep(puzzle: Puzzle, prompt: TextRef | null): MovesStep {
  const solutionUci = puzzle.movesUci.slice(1);
  return {
    kind: 'moves',
    prompt,
    solutionUci,
    acceptedFirstMovesUci: solutionUci.slice(0, 1),
    feedback: null,
  };
}

export function buildThemeExplanation(puzzle: Puzzle): TextRef {
  return { kind: 'key', key: `puzzles.theme.${puzzle.theme}` };
}

export function buildPuzzleUrl(puzzle: Puzzle): string {
  return `${PUZZLE_URL_PREFIX}${puzzle.puzzleId}`;
}

// @FollowsBlueprint core-projection
export function buildPuzzleCard(skill: PuzzleSkill, puzzle: Puzzle): TrainingCard {
  return {
    cardId: buildTrainingCardId(CARD_KIND_BY_SKILL[skill], puzzle.puzzleId),
    skill,
    rating: puzzle.rating,
    board: buildPuzzleBoard(puzzle),
    steps: [buildSolutionStep(puzzle, null)],
    explanation: buildThemeExplanation(puzzle),
    sourceUrl: buildPuzzleUrl(puzzle),
  };
}
