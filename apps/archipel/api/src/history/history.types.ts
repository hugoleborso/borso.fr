import type { Resource } from '@domain/board/board.types';
import type {
  BotLevel,
  Expansion,
  Mode,
  PlayerColour,
  SeatIndex,
  SeatKind,
} from '@domain/game-settings.types';
import type { GameStatus } from '@domain/game-state.types';
import type { GroupOffer } from '../groups/group-offer.core';

// @FollowsBlueprint domain-types-module
export interface HistorySeat {
  readonly seat: SeatIndex;
  readonly kind: SeatKind;
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly botLevel: BotLevel | null;
  readonly points: number | null;
}

export interface HistoryEntry {
  readonly code: string;
  readonly status: GameStatus;
  readonly mode: Mode;
  readonly expansions: readonly Expansion[];
  readonly pointTarget: number;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly groupId: string | null;
  readonly ownSeat: SeatIndex;
  readonly seats: readonly HistorySeat[];
  readonly winner: SeatIndex | null;
}

export interface HistoryPage {
  readonly games: readonly HistoryEntry[];
  readonly next: string | null;
}

export interface HistoryCursor {
  readonly playedAt: Date;
  readonly gameCode: string;
}

export interface DiceCount {
  readonly sum: number;
  readonly rolled: number;
  readonly expected: number;
}

export type ResourceCounts = Readonly<Record<Resource, number>>;

export interface SeatTally {
  readonly seat: SeatIndex;
  readonly received: ResourceCounts;
  readonly lostToBlocker: number;
  readonly lostToDiscard: number;
  readonly tradesWithPlayers: number;
  readonly tradesWithBank: number;
}

export interface PointsMoment {
  readonly revision: number;
  readonly turn: number;
  readonly points: readonly number[];
}

export const KEY_MOMENT_KINDS = ['longest-road', 'largest-army', 'victory'] as const;
export type KeyMomentKind = (typeof KEY_MOMENT_KINDS)[number];

export interface KeyMoment {
  readonly revision: number;
  readonly turn: number;
  readonly seat: SeatIndex;
  readonly kind: KeyMomentKind;
}

export interface AwardHolder {
  readonly seat: SeatIndex;
  readonly size: number;
}

export interface GameStatistics {
  readonly rollCount: number;
  readonly turnCount: number;
  readonly durationSeconds: number;
  readonly winner: SeatIndex | null;
  readonly finalPoints: readonly number[];
  readonly dice: readonly DiceCount[];
  readonly tallies: readonly SeatTally[];
  readonly longestRoad: AwardHolder | null;
  readonly largestArmy: AwardHolder | null;
  readonly pointsOverTime: readonly PointsMoment[];
  readonly keyMoments: readonly KeyMoment[];
}

export interface StatisticsAnswer {
  readonly code: string;
  readonly mode: Mode;
  readonly expansions: readonly Expansion[];
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly groupId: string | null;
  readonly groupOffer: GroupOffer | null;
  readonly seats: readonly HistorySeat[];
  readonly statistics: GameStatistics;
}
