import type { BotLevel, Mode, PlayerColour } from '@domain/game-settings.types';

// @FollowsBlueprint domain-types-module
export interface GroupMember {
  readonly playerId: string;
  readonly nickname: string;
  readonly colour: PlayerColour | null;
  readonly isYou: boolean;
}

export interface GroupLiveGame {
  readonly code: string;
  readonly status: 'lobby' | 'live';
  readonly startedAt: string;
}

export interface GroupSummary {
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly members: readonly GroupMember[];
  readonly gamesPlayed: number;
  readonly lastPlayedAt: string | null;
  readonly liveGame: GroupLiveGame | null;
}

export interface LeaderboardRow {
  readonly rank: number;
  readonly playerId: string;
  readonly nickname: string;
  readonly colour: PlayerColour | null;
  readonly isYou: boolean;
  readonly gamesPlayed: number;
  readonly wins: number;
  readonly winRate: number;
  readonly totalPoints: number;
  readonly averagePoints: number;
}

export interface GroupGameWinner {
  readonly nickname: string;
  readonly botLevel: BotLevel | null;
  readonly colour: PlayerColour;
  readonly points: number;
}

export interface GroupGameResult {
  readonly code: string;
  readonly mode: Mode;
  readonly finishedAt: string | null;
  readonly winner: GroupGameWinner | null;
}

export interface LeaderboardAnswer {
  readonly rows: readonly LeaderboardRow[];
  readonly games: readonly GroupGameResult[];
}
