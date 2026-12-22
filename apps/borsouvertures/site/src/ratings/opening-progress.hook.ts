import { use, useMemo } from 'react';
import { readPlayedGamesRequest, usePlayedGames } from '@/games/played-games.store';
import { readNow } from '@/review/review-effects.setup';
import { useReviewLog } from '@/review/review-log.store';
import { useCardRatings } from './card-ratings.hook';
import { readOpeningIndexRequest } from './opening-index.setup';
import type { TimeClassView } from './opening-performance.core';
import { type OpeningProgress, projectOpeningProgress } from './opening-progress.core';
import { hasOpeningToName, mapOpeningByCardId, mapOpeningByGameId } from './opening-record.core';

// @FollowsBlueprint hook-external-store
export function useOpeningProgress(view: TimeClassView): OpeningProgress {
  const ratingByCardId = useCardRatings();
  const { events } = useReviewLog();
  use(readPlayedGamesRequest());
  const games = usePlayedGames();
  const index = use(readOpeningIndexRequest(hasOpeningToName(games, events)));
  const openingByGameId = useMemo(() => mapOpeningByGameId(games, index), [games, index]);
  return useMemo(
    () =>
      projectOpeningProgress({
        games,
        events,
        ratingByCardId,
        openingByGameId,
        openingByCardId: mapOpeningByCardId(events, index),
        view,
        now: readNow(),
      }),
    [games, events, ratingByCardId, openingByGameId, index, view],
  );
}
