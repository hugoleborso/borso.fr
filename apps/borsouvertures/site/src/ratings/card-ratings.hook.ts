import { use, useSyncExternalStore } from 'react';
import { readReviewLogRequest, useReviewLog } from '@/review/review-log.store';
import { type CardRatings, listAnsweredSkills } from './card-ratings.core';
import {
  readCardRatings,
  readCardRatingsRequest,
  subscribeToCardRatings,
} from './card-ratings.setup';

// @FollowsBlueprint hook-external-store
export function useCardRatings(): CardRatings {
  use(readReviewLogRequest());
  const { events } = useReviewLog();
  use(readCardRatingsRequest(listAnsweredSkills(events)));
  return useSyncExternalStore(subscribeToCardRatings, readCardRatings);
}
