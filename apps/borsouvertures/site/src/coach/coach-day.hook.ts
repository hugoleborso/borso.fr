import { use, useMemo } from 'react';
import { useGameAnalyses } from '@/games/game-analyses.store';
import { usePlayedGames } from '@/games/played-games.store';
import { useCardRatings } from '@/ratings/card-ratings.hook';
import { readOpeningIndexRequest } from '@/ratings/opening-index.setup';
import {
  countNameAnswers,
  mapOpeningByCardId,
  mapOpeningByGameId,
} from '@/ratings/opening-record.core';
import { FEWEST_ANSWERS_FOR_A_GAP, FEWEST_GAMES_FOR_A_GAP } from '@/ratings/rating-gap.core';
import { readNow, readUtcOffsetMinutes } from '@/review/review-effects.setup';
import { useReviewLog } from '@/review/review-log.store';
import { readSchedulerRequest } from '@/review/scheduler-resource.setup';
import type { ProgressSnapshot } from './celebration.core';
import { type CoachAdvice, composeCoachAdvice } from './coach-advice.core';
import { projectCoachDay, projectCoachSituation, replayStatesBeforeToday } from './coach-day.core';

interface CoachDayView {
  progress: ProgressSnapshot;
  advice: CoachAdvice;
  hasGames: boolean;
}

// @FollowsBlueprint hook-external-store
export function useCoachDay(): CoachDayView {
  const ratingByCardId = useCardRatings();
  const scheduler = use(readSchedulerRequest());
  const { events } = useReviewLog();
  const games = usePlayedGames();
  const analyses = useGameAnalyses();
  const canCompareOpenings =
    games.length >= FEWEST_GAMES_FOR_A_GAP && countNameAnswers(events) >= FEWEST_ANSWERS_FOR_A_GAP;
  const index = use(readOpeningIndexRequest(canCompareOpenings));
  const openingByGameId = useMemo(() => mapOpeningByGameId(games, index), [games, index]);
  return useMemo(() => {
    const now = readNow();
    const utcOffsetMinutes = readUtcOffsetMinutes();
    const input = {
      events,
      ratingByCardId,
      games,
      analyses,
      statesBeforeToday: replayStatesBeforeToday(events, scheduler, now, utcOffsetMinutes),
      now,
      utcOffsetMinutes,
      openingByGameId,
      openingByCardId: mapOpeningByCardId(events, index),
    };
    const day = projectCoachDay(input);
    return {
      progress: day.progress,
      advice: composeCoachAdvice(projectCoachSituation(input, day)),
      hasGames: games.length > 0,
    };
  }, [events, ratingByCardId, games, analyses, scheduler, openingByGameId, index]);
}
