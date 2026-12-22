import { buildTrainingCardId } from '@domain/review-event.core';
import type { Side } from '@/state/persistedState.utils';
import type { TrainingCard } from '../training-card.types';
import { buildContentText, buildOrderedChoices, buildStillBoard } from './written-choice.core';
import type { CataloguePlan, StrategyEntry, WrittenChoice } from './written-content.types';

function selectSideToMove(fen: string): Side {
  return fen.includes(' b ') ? 'black' : 'white';
}

function selectOfferedPlans(
  entry: StrategyEntry,
  catalogue: readonly CataloguePlan[],
): WrittenChoice[] {
  const offeredIds = new Set(entry.plans.map((plan) => plan.id));
  return catalogue
    .filter((plan) => offeredIds.has(plan.id))
    .map(({ id, label }) => ({ id, text: label }));
}

// @FollowsBlueprint core-projection
export function buildStrategyCard(
  entry: StrategyEntry,
  catalogue: readonly CataloguePlan[],
): TrainingCard {
  return {
    cardId: buildTrainingCardId('strategy', entry.id),
    skill: 'strategy',
    rating: entry.rating,
    board: buildStillBoard({ fen: entry.fen, orientation: selectSideToMove(entry.fen) }),
    steps: [
      {
        kind: 'choice',
        prompt: buildContentText(entry.question),
        choices: buildOrderedChoices(selectOfferedPlans(entry, catalogue), `plans-${entry.id}`),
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
    startingMoveUci: entry.plans.find((plan) => plan.id === entry.planAnswerId)?.moveUci,
  };
}
