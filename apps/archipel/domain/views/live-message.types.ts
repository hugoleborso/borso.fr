import type { ActionRecord } from '../action.types';
import type { BotProfile, PlayerColour, SeatIndex, SeatKind } from '../game-settings.types';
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
