import { buildTrainingCardId } from '@domain/review-event.core';
import type { TrainingCard } from '../training-card.types';
import { sortByStableOrder } from './stable-order.utils';
import { buildContentText, buildOrderedChoices, buildStillBoard } from './written-choice.core';
import type { PatternEntry, PatternPosition } from './written-content.types';

const WRONG_NAME_COUNT = 3;

export function listWrongPatterns(
  answer: PatternEntry,
  position: PatternPosition,
  patterns: readonly PatternEntry[],
): PatternEntry[] {
  const trueIds = new Set([answer.id, ...(position.alsoShows ?? [])]);
  const candidates = patterns.filter((pattern) => !trueIds.has(pattern.id));
  return sortByStableOrder(candidates, `${answer.id}-${position.id}`).slice(0, WRONG_NAME_COUNT);
}

function buildPatternCard(
  answer: PatternEntry,
  position: PatternPosition,
  patterns: readonly PatternEntry[],
): TrainingCard {
  const subject = `${answer.id}-${position.id}`;
  const names = [answer, ...listWrongPatterns(answer, position, patterns)].map((pattern) => ({
    id: pattern.id,
    text: pattern.name,
  }));
  return {
    cardId: buildTrainingCardId('pattern', subject),
    skill: 'patterns',
    rating: answer.rating,
    board: buildStillBoard(position),
    steps: [
      {
        kind: 'choice',
        prompt: { kind: 'key', key: 'written.pattern.question' },
        choices: buildOrderedChoices(names, `names-${subject}`),
        answerId: answer.id,
        feedback: null,
      },
    ],
    explanation: buildContentText({
      en: `${answer.idea.en} ${answer.plansForReader.en}`,
      fr: `${answer.idea.fr} ${answer.plansForReader.fr}`,
    }),
    sourceUrl: null,
  };
}

// @FollowsBlueprint core-projection
export function buildPatternCards(patterns: readonly PatternEntry[]): TrainingCard[] {
  return patterns.flatMap((pattern) =>
    pattern.positions.map((position) => buildPatternCard(pattern, position, patterns)),
  );
}
