import { buildTrainingCardId } from '@domain/review-event.core';
import type { Side } from '@/state/persistedState.utils';
import type { TrainingCard } from '../training-card.types';
import { buildContentText, buildOrderedChoices, buildStillBoard } from './written-choice.core';
import type { StrategyEntry } from './written-content.types';

function selectSideToMove(fen: string): Side {
  return fen.includes(' b ') ? 'black' : 'white';
}

// @FollowsBlueprint core-projection
export function buildStrategyCard(entry: StrategyEntry): TrainingCard {
  return {
    cardId: buildTrainingCardId('strategy', entry.id),
    skill: 'strategy',
    rating: entry.rating,
    board: buildStillBoard({ fen: entry.fen, orientation: selectSideToMove(entry.fen) }),
    steps: [
      {
        kind: 'choice',
        prompt: buildContentText(entry.question),
        choices: buildOrderedChoices(entry.plans, `plans-${entry.id}`),
        answerId: entry.planAnswerId,
        feedback: buildContentText(entry.planFeedback),
      },
      {
        kind: 'choice',
        prompt: { kind: 'key', key: 'written.strategy.why' },
        choices: buildOrderedChoices(entry.reasons, `reasons-${entry.id}`),
        answerId: entry.reasonAnswerId,
        feedback: null,
      },
    ],
    explanation: buildContentText(entry.explanation),
    sourceUrl: entry.source ?? null,
  };
}
