import type { PlayerColour, SeatIndex } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { paintPlayerColour, selectSeatColour } from '@site/styles/player-colours.utils';
import { selectActiveSeat, selectOwnSeat } from './game-screen.core';

export interface TurnLight {
  readonly seat: SeatIndex;
  readonly fill: string;
  readonly edge: string;
  readonly isOwn: boolean;
}

export function selectTurnSeat(view: SeatView): SeatIndex | null {
  const isWatchedLive = view.viewer.kind !== 'replay' && view.phase !== 'finished';
  return isWatchedLive ? selectActiveSeat(view) : null;
}

// @FollowsBlueprint core-view-projection
export function lightTurn(view: SeatView, colours: readonly PlayerColour[]): TurnLight | null {
  const seat = selectTurnSeat(view);
  if (seat === null) return null;
  const { fill, edge } = paintPlayerColour(selectSeatColour(colours, seat));
  return { seat, fill, edge, isOwn: seat === selectOwnSeat(view) };
}
