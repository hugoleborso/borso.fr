import type { SeatIndex } from '@domain/game-settings.types';
import type { GameStatus } from '@domain/game-state.types';
import type { Viewer } from '@domain/views/seat-view.types';

export interface OpenConnection {
  readonly seatIndex: SeatIndex | null;
}

// @FollowsBlueprint core-decision
export function listConnectedSeats(connections: readonly OpenConnection[]): SeatIndex[] {
  const seats = connections.flatMap((connection) =>
    connection.seatIndex === null ? [] : [connection.seatIndex],
  );
  return [...new Set(seats)].toSorted((left, right) => left - right);
}

export function selectConnectionViewer(seatIndex: SeatIndex | null): Viewer {
  return seatIndex === null ? { kind: 'spectator' } : { kind: 'seat', seat: seatIndex };
}

export function selectLeavingSeat(
  status: GameStatus | null,
  seatIndex: SeatIndex | null,
  stillOpen: readonly OpenConnection[],
): SeatIndex | null {
  if (status !== 'live') return null;
  return stillOpen.some((connection) => connection.seatIndex === seatIndex) ? null : seatIndex;
}
