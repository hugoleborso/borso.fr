import type { GameStatus } from '@domain/game-state.types';
import type { GameErrorCode } from '../helpers/errors/game-error.types';
import type { SeatRow } from './games.repository';

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function refuseRematch(status: GameStatus, isHost: boolean): GameErrorCode | null {
  if (status !== 'finished') return 'not-finished';
  return isHost ? null : 'not-host';
}

// @FollowsBlueprint core-next-round-of-the-same-group
export function buildRematchSeats(seats: readonly SeatRow[], rematchCode: string): SeatRow[] {
  return seats.map((seat) => ({ ...seat, gameCode: rematchCode, readyAt: null }));
}
