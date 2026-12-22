import { formatLocalizedMove } from '../openings/localized-notation.utils';
import { buildTrainingCardId } from '@domain/review-event.core';
import {
  buildPuzzleBoard,
  buildPuzzleUrl,
  buildSolutionStep,
  buildThemeExplanation,
} from '../puzzles/puzzle-cards.core';
import type { Puzzle } from '../puzzles/puzzle-document.core';
import type { ChoiceStep, TrainingCard, TrainingChoice } from '../training-card.types';
import type { ReflexPosition } from './reflex-position.core';

type ReflexQuestion = 'checks' | 'captures' | 'danger';

const CHOICE_COUNT = 4;
const FOUND_SEPARATOR = ', ';

function sumCharacterCodes(text: string): number {
  return Array.from(text, (character) => character.charCodeAt(0)).reduce(
    (sum, code) => sum + code,
    0,
  );
}

function buildCountChoice(count: number): TrainingChoice {
  const label = String(count);
  return { id: label, label: { kind: 'content', text: { en: label, fr: label } } };
}

export function buildCountChoices(count: number, seed: string): TrainingChoice[] {
  const lowerChoices = sumCharacterCodes(seed) % CHOICE_COUNT;
  const lowestCount = Math.max(0, count - lowerChoices);
  return Array.from({ length: CHOICE_COUNT }, (_, index) => buildCountChoice(lowestCount + index));
}

function buildCountStep(
  question: ReflexQuestion,
  found: readonly string[],
  puzzleId: string,
): ChoiceStep {
  const keyPrefix = `puzzles.reflex.${question}`;
  return {
    kind: 'choice',
    prompt: { kind: 'key', key: `${keyPrefix}.prompt`, spokenKey: `${keyPrefix}.spoken-prompt` },
    choices: buildCountChoices(found.length, `${puzzleId}${question}`),
    answerId: String(found.length),
    feedback:
      found.length === 0
        ? { kind: 'key', key: `${keyPrefix}.none` }
        : {
            kind: 'key',
            key: `${keyPrefix}.found`,
            values: { found: formatLocalizedMove(found.join(FOUND_SEPARATOR)) },
          },
  };
}

function buildReflexCard(puzzle: Puzzle, position: ReflexPosition): TrainingCard {
  const { puzzleId } = puzzle;
  return {
    cardId: buildTrainingCardId('reflex', puzzleId),
    skill: 'reflex',
    rating: puzzle.rating,
    board: buildPuzzleBoard(puzzle),
    steps: [
      buildCountStep('checks', position.checksSan, puzzleId),
      buildCountStep('captures', position.capturesSan, puzzleId),
      buildCountStep('danger', position.squaresInDanger, puzzleId),
      buildSolutionStep(puzzle, { kind: 'key', key: 'puzzles.reflex.play' }),
    ],
    explanation: buildThemeExplanation(puzzle),
    sourceUrl: buildPuzzleUrl(puzzle),
  };
}

// @FollowsBlueprint core-projection
export function buildReflexCards(
  puzzles: readonly Puzzle[],
  positions: readonly ReflexPosition[],
): TrainingCard[] {
  const positionById = new Map(positions.map((position) => [position.puzzleId, position]));
  return puzzles.flatMap((puzzle) => {
    const position = positionById.get(puzzle.puzzleId);
    return position === undefined ? [] : [buildReflexCard(puzzle, position)];
  });
}
