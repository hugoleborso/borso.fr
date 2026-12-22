import { deriveCalendarDay } from '@domain/calendar-day.core';
import { readGameAnalyses, readGameAnalysesRequest } from '@/games/game-analyses.store';
import { refreshRecentGames } from '@/games/game-import.setup';
import { readPlayedGames, readPlayedGamesRequest } from '@/games/played-games.store';
import { selectGamesFullyReplayed } from '@/games/replayed-games.core';
import { listAnsweredSkills } from '@/ratings/card-ratings.core';
import { loadMissingCardRatings } from '@/ratings/card-ratings.setup';
import {
  buildUuid,
  readNow,
  readThisDeviceId,
  readUtcOffsetMinutes,
} from '@/review/review-effects.setup';
import { appendReviewEvent, readReviewLog, readReviewLogRequest } from '@/review/review-log.store';

export function storeReplayedGames(): void {
  const { events } = readReviewLog();
  for (const cardId of selectGamesFullyReplayed(events, readGameAnalyses(), readPlayedGames())) {
    const now = readNow();
    appendReviewEvent({
      id: buildUuid(),
      cardId,
      outcome: 'recalled',
      reviewedAt: now.toISOString(),
      calendarDay: deriveCalendarDay(now, readUtcOffsetMinutes()),
      deviceId: readThisDeviceId(),
      receivedAt: null,
    });
  }
}

// @FollowsBlueprint browser-edge-module
export async function openCoachDay(): Promise<void> {
  await Promise.all([readReviewLogRequest(), readPlayedGamesRequest(), readGameAnalysesRequest()]);
  storeReplayedGames();
  await loadMissingCardRatings(listAnsweredSkills(readReviewLog().events));
  await refreshRecentGames(readNow());
}
