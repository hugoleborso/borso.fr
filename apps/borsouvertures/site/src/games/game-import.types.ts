export type GameImportOutcome =
  | 'imported'
  | 'unknown-player'
  | 'refused'
  | 'offline'
  | 'unreadable';

export type GameImportStatus = 'idle' | 'running' | 'stopped' | GameImportOutcome;

// @FollowsBlueprint domain-types-module
export interface GameImportProgress {
  playerName: string;
  status: GameImportStatus;
  gameCount: number;
  readSteps: number;
  totalSteps: number | null;
  canResume: boolean;
}
