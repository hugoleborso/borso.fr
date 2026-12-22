import { useMemo } from 'react';
import { readNow } from '@/review/review-effects.setup';
import { useReviewLog } from '@/review/review-log.store';
import type { Skill } from '@/training/training-card.types';
import { useCardRatings } from './card-ratings.hook';
import { type LevelProgress, projectLevel } from './level.core';
import { projectPoints } from './points.core';
import { projectSkillRatings, type TrainingStanding } from './training-rating.core';

// @FollowsBlueprint hook-external-store
export function useSkillRatings(): ReadonlyMap<Skill, TrainingStanding> {
  const ratingByCardId = useCardRatings();
  const { events } = useReviewLog();
  return useMemo(
    () => projectSkillRatings(events, ratingByCardId, readNow()),
    [events, ratingByCardId],
  );
}

export function useLevel(): { total: number; level: LevelProgress } {
  const ratingByCardId = useCardRatings();
  const { events } = useReviewLog();
  return useMemo(() => {
    const { total } = projectPoints(events, ratingByCardId, readNow());
    return { total, level: projectLevel(total) };
  }, [events, ratingByCardId]);
}
