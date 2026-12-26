import { use, useMemo } from 'react';
import { readGameAnalysesRequest } from '@/games/game-analyses.store';
import { readPlayedGamesRequest, usePlayedGames } from '@/games/played-games.store';
import { useReplayableAnalyses } from '@/games/replayable-analyses.hook';
import { useCardRatings } from '@/ratings/card-ratings.hook';
import { readOpeningIndexRequest } from '@/ratings/opening-index.setup';
import {
  canCompareOpenings,
  mapOpeningByCardId,
  mapOpeningByGameId,
} from '@/ratings/opening-record.core';
import { readNow, readUtcOffsetMinutes } from '@/review/review-effects.setup';
import { useReviewLog } from '@/review/review-log.store';
import { readSchedulerRequest } from '@/review/scheduler-resource.setup';
import { useAppState } from '@/state/appState';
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
  const { foundOnReturn, pickedGoals } = useAppState();
  use(readPlayedGamesRequest());
  use(readGameAnalysesRequest());
  const games = usePlayedGames();
  const analyses = useReplayableAnalyses();
  const index = use(readOpeningIndexRequest(canCompareOpenings(games, events)));
  return useMemo(() => {
    const now = readNow();
    const utcOffsetMinutes = readUtcOffsetMinutes();
    const input = {
      events,
      foundOnReturn,
      pickedGoals,
      ratingByCardId,
      games,
      analyses,
      statesBeforeToday: replayStatesBeforeToday(events, scheduler, now, utcOffsetMinutes),
      now,
      utcOffsetMinutes,
      openingByGameId: mapOpeningByGameId(games, index),
      openingByCardId: mapOpeningByCardId(events, index),
    };
    const day = projectCoachDay(input);
    return {
      progress: day.progress,
      advice: composeCoachAdvice(projectCoachSituation(input, day)),
      hasGames: games.length > 0,
    };
  }, [events, foundOnReturn, pickedGoals, ratingByCardId, games, analyses, scheduler, index]);
}
