import type { ActionRecord } from '../action.types';
import type { HandCardCounts } from '../board/board.types';
import type { DicePair } from '../dice.types';
import type { BotProfile, PlayerColour, SeatIndex, SeatKind } from '../game-settings.types';
import type { TakeoverReason } from '../game-state.types';
import type { SeatView } from './seat-view.types';

export const REACTIONS = [
  'cheer',
  'laugh',
  'wow',
  'thanks',
  'sorry',
  'grumble',
  'thinking',
  'well-played',
] as const;
export type Reaction = (typeof REACTIONS)[number];

export interface SeatAbsence {
  readonly seat: SeatIndex;
  readonly since: string;
}

export const BUILT_PIECES = [
  'road',
  'ship',
  'settlement',
  'city',
  'city-wall',
  'defender',
  'improvement',
] as const;
export type BuiltPiece = (typeof BUILT_PIECES)[number];

export interface AbsenceSummary {
  readonly reason: TakeoverReason;
  readonly turns: number;
  readonly dice: DicePair | null;
  readonly received: HandCardCounts;
  readonly stolen: HandCardCounts;
  readonly built: readonly { readonly piece: BuiltPiece; readonly count: number }[];
  readonly points: { readonly before: number; readonly after: number };
}

export interface TableSeat {
  readonly seat: SeatIndex;
  readonly kind: SeatKind;
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly bot: BotProfile | null;
  readonly isReady: boolean;
}

// @FollowsBlueprint domain-types-module
export type LiveMessage =
  | {
      readonly kind: 'view';
      readonly view: SeatView;
      readonly records: readonly ActionRecord[];
      readonly absence: AbsenceSummary | null;
    }
  | { readonly kind: 'table'; readonly table: readonly TableSeat[] }
  | {
      readonly kind: 'presence';
      readonly connectedSeats: readonly SeatIndex[];
      readonly absences: readonly SeatAbsence[];
      readonly hostSeat: SeatIndex;
      readonly spectatorCount: number;
    }
  | { readonly kind: 'rematch'; readonly code: string | null }
  | { readonly kind: 'group'; readonly groupId: string }
  | {
      readonly kind: 'reaction';
      readonly from: SeatIndex | null;
      readonly reaction: Reaction;
      readonly target: SeatIndex | null;
    };
