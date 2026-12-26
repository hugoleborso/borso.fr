import type { Side } from '@/state/persistedState.utils';

export type GameSite = 'chesscom' | 'lichess';
export type TimeClass = 'bullet' | 'blitz' | 'rapid' | 'daily';
export type GameOutcome = 'won' | 'lost' | 'drawn';
export type GameEnding = 'checkmate' | 'resignation' | 'timeout' | 'draw' | 'other';

// @FollowsBlueprint domain-types-module
export interface PlayedGame {
  id: string;
  site: GameSite;
  url: string;
  endedAt: string;
  timeClass: TimeClass;
  isRated: boolean;
  readerSide: Side;
  readerRating: number;
  opponentName: string;
  opponentRating: number;
  outcome: GameOutcome;
  ending: GameEnding;
  movesUci: string[];
  initialSeconds: number | null;
  incrementSeconds: number | null;
  clockSecondsByPly: number[] | null;
}

export type ReplayKind = 'blunder' | 'miss';

export type EngineGrade =
  | ReplayKind
  | 'mistake'
  | 'inaccuracy'
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good';

export type MoveGrade = EngineGrade | 'book';

export interface GradedMove {
  grade: EngineGrade;
  loss: number;
}

export interface GameBlunder {
  kind: ReplayKind;
  ply: number;
  fen: string;
  playedUci: string;
  bestUci: string;
  acceptedUci: string[];
  winningPercentBefore: number;
  winningPercentAfter: number;
}

export interface GameAnalysis {
  id: string;
  analysedAt: string;
  blunders: GameBlunder[];
  grades?: GradedMove[] | undefined;
}
