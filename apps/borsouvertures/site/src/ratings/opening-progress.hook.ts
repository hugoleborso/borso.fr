import { use, useMemo } from 'react';
import { readPlayedGamesRequest, usePlayedGames } from '@/games/played-games.store';
import { readOpeningIndexRequest } from './opening-index.setup';
import type { TimeClassView } from './opening-performance.core';
import { type OpeningProgress, projectOpeningProgress } from './opening-progress.core';
import { mapOpeningByGameId } from './opening-record.core';

// @FollowsBlueprint hook-external-store
export function useOpeningProgress(view: TimeClassView): OpeningProgress {
  use(readPlayedGamesRequest());
  const games = usePlayedGames();
  const index = use(readOpeningIndexRequest(games.length > 0));
  const openingByGameId = useMemo(() => mapOpeningByGameId(games, index), [games, index]);
  return useMemo(
    () => projectOpeningProgress({ games, openingByGameId, view }),
    [games, openingByGameId, view],
  );
}
