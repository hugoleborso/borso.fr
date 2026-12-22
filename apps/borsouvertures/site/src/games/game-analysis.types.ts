export type GameAnalysisStatus = 'idle' | 'running' | 'done' | 'stopped' | 'failed';

// @FollowsBlueprint domain-types-module
export interface GameAnalysisProgress {
  status: GameAnalysisStatus;
  gameId: string | null;
  doneGames: number;
  totalGames: number;
  donePositions: number;
  totalPositions: number;
}
