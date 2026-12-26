import { use, useMemo } from 'react';
import type { BuiltDeck } from '@/decks/deck.utils';
import { useCardRatings } from '@/ratings/card-ratings.hook';
import { useAppState } from '@/state/appState';
import { readNow, readUtcOffsetMinutes } from './review-effects.setup';
import { useReviewLog } from './review-log.store';
import { readSchedulerRequest } from './scheduler-resource.setup';
import { projectTrainerStatistics, type TrainerStatistics } from './trainer-statistics.core';

// @FollowsBlueprint hook-external-store
export function useTrainerStatistics(decks: readonly BuiltDeck[]): TrainerStatistics {
  const ratingByCardId = useCardRatings();
  const scheduler = use(readSchedulerRequest());
  const { events } = useReviewLog();
  const { pickedGoals } = useAppState();
  return useMemo(
    () =>
      projectTrainerStatistics({
        decks,
        events,
        ratingByCardId,
        pickedGoals,
        scheduler,
        now: readNow(),
        utcOffsetMinutes: readUtcOffsetMinutes(),
      }),
    [decks, events, ratingByCardId, pickedGoals, scheduler],
  );
}
