import { buildTrainingCardId } from '@domain/review-event.core';
import type { TrainingCard, TrainingStep } from '../training-card.types';
import { buildContentText, buildOrderedChoices, buildStillBoard } from './written-choice.core';
import type { EndgameEntry } from './written-content.types';

function buildEndgameStep(entry: EndgameEntry): TrainingStep {
  const prompt = buildContentText(entry.question);
  if (entry.kind === 'choice') {
    return {
      kind: 'choice',
      prompt,
      choices: buildOrderedChoices(entry.choices, entry.id),
      answerId: entry.answerId,
      feedback: null,
      isTurnShown: true,
    };
  }
  const acceptedMoves = new Set([
    ...entry.solutionUci.slice(0, 1),
    ...(entry.acceptedFirstMovesUci ?? []),
  ]);
  return {
    kind: 'moves',
    prompt,
    solutionUci: entry.solutionUci,
    acceptedFirstMovesUci: [...acceptedMoves],
    feedback: null,
  };
}

// @FollowsBlueprint core-projection
export function buildEndgameLessonCard(entry: EndgameEntry): TrainingCard {
  return {
    cardId: buildTrainingCardId('endgame', entry.id),
    skill: 'endgames',
    rating: entry.rating,
    board: buildStillBoard(entry),
    steps: [buildEndgameStep(entry)],
    explanation: buildContentText(entry.rule),
    sourceUrl: null,
  };
}
