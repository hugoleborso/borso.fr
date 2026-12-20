import type { SeatIndex } from '../game-settings.types';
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

// @FollowsBlueprint domain-types-module
export type LiveMessage =
  | { readonly kind: 'view'; readonly view: SeatView }
  | {
      readonly kind: 'presence';
      readonly connectedSeats: readonly SeatIndex[];
      readonly absences: readonly SeatAbsence[];
    }
  | {
      readonly kind: 'reaction';
      readonly from: SeatIndex | null;
      readonly reaction: Reaction;
      readonly target: SeatIndex | null;
    };
