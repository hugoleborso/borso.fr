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

export function readAnalysedIds(analyses: readonly GameAnalysis[]): {
  analysedIds: ReadonlySet<string>;
  gradedIds: ReadonlySet<string>;
} {
  return {
    analysedIds: new Set(analyses.map(({ id }) => id)),
    gradedIds: new Set(analyses.filter(({ grades }) => grades !== undefined).map(({ id }) => id)),
  };
}

// @FollowsBlueprint domain-shared-selection
export function listGamesToAnalyse(
  games: readonly PlayedGame[],
  analyses: readonly GameAnalysis[],
): PlayedGame[] {
  const { analysedIds, gradedIds } = readAnalysedIds(analyses);
  return games
    .filter((game) => !gradedIds.has(game.id))
    .map((game) => ({
      game,
      pass: Number(analysedIds.has(game.id)),
      week: selectWeek(game.endedAt),
      rank: RANK_BY_TIME_CLASS[game.timeClass],
      endedAt: Date.parse(game.endedAt),
    }))
    .toSorted(
      (left, right) =>
        left.pass - right.pass ||
        right.week - left.week ||
        left.rank - right.rank ||
        right.endedAt - left.endedAt,
    )
    .map(({ game }) => game);
}
