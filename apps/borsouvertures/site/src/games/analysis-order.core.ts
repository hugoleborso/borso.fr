import type { GameAnalysis, PlayedGame, TimeClass } from './played-game.types';

const WEEK_MILLISECONDS = 604_800_000;
const MONDAY_OFFSET_MILLISECONDS = 259_200_000;

export const ANALYSIS_BATCH_SIZE = 20;

const RANK_BY_TIME_CLASS: Readonly<Record<TimeClass, number>> = {
  rapid: 0,
  blitz: 0,
  daily: 0,
  bullet: 1,
};

function selectWeek(endedAt: string): number {
  return Math.floor((Date.parse(endedAt) + MONDAY_OFFSET_MILLISECONDS) / WEEK_MILLISECONDS);
}

// @FollowsBlueprint domain-shared-selection
export function listGamesToAnalyse(
  games: readonly PlayedGame[],
  analyses: readonly GameAnalysis[],
): PlayedGame[] {
  const analysedIds = new Set(analyses.map((analysis) => analysis.id));
  return games
    .filter((game) => !analysedIds.has(game.id))
    .map((game) => ({
      game,
      week: selectWeek(game.endedAt),
      rank: RANK_BY_TIME_CLASS[game.timeClass],
      endedAt: Date.parse(game.endedAt),
    }))
    .toSorted(
      (left, right) =>
        right.week - left.week || left.rank - right.rank || right.endedAt - left.endedAt,
    )
    .map(({ game }) => game);
}
