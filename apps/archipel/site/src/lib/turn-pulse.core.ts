import type { SeatView } from '@domain/views/seat-view.types';
import { selectActiveSeat, selectOwnSeat } from './game-screen.core';

// @FollowsBlueprint core-view-projection
export function isTurnHandedToViewer(
  before: SeatView | undefined,
  after: SeatView | undefined,
): boolean {
  if (after === undefined) return false;
  const own = selectOwnSeat(after);
  if (own === null || selectActiveSeat(after) !== own) return false;
  return before === undefined || selectActiveSeat(before) !== own;
}
