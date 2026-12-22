import type { GameAnalysisProgress } from './game-analysis.types';

export function selectAnalysisShare(progress: GameAnalysisProgress): number {
  const { doneGames, totalGames } = progress;
  if (totalGames === 0) return 0;
  return Math.min((doneGames + selectGameShare(progress)) / totalGames, 1);
}

// @FollowsBlueprint core-view-intent
export function selectGameShare({ donePositions, totalPositions }: GameAnalysisProgress): number {
  return totalPositions === 0 ? 0 : donePositions / totalPositions;
}

export function selectGamePosition({ doneGames, totalGames }: GameAnalysisProgress): number {
  return Math.min(doneGames + 1, totalGames);
}
