import type { ActionRecord } from '@domain/action.types';
import type { SeatIndex, SeatKind } from '@domain/game-settings.types';
import type { GameStatus } from '@domain/game-state.types';
import type { SeatAbsence } from '@domain/views/live-message.types';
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

export interface OpenAbsence {
  readonly seatIndex: SeatIndex;
  readonly since: Date;
}

export function listUnconnectedAbsences(
  absences: readonly OpenAbsence[],
  connections: readonly OpenConnection[],
): SeatAbsence[] {
  const connected = listConnectedSeats(connections);
  return absences
    .filter((absence) => !connected.includes(absence.seatIndex))
    .map((absence) => ({ seat: absence.seatIndex, since: absence.since.toISOString() }));
}

export function countSpectators(connections: readonly OpenConnection[]): number {
  return connections.filter((connection) => connection.seatIndex === null).length;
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

export interface SeatClaim {
  readonly seatIndex: SeatIndex;
  readonly kind: SeatKind;
  readonly claimedAt: Date;
}

export interface TableFacts {
  readonly status: GameStatus;
  readonly hostSeat: SeatIndex;
  readonly seats: readonly SeatClaim[];
}

export function selectNextHost(
  table: TableFacts,
  leavingSeat: SeatIndex | null,
  stillOpen: readonly OpenConnection[],
): SeatIndex | null {
  if (leavingSeat !== table.hostSeat) return null;
  const connected = listConnectedSeats(stillOpen);
  if (connected.includes(leavingSeat)) return null;
  return findOldestHumanClaim(table.seats, (seat) => connected.includes(seat));
}

export function findOldestHumanClaim(
  seats: readonly SeatClaim[],
  isCandidate: (seat: SeatIndex) => boolean,
): SeatIndex | null {
  const oldest = seats
    .filter((claim) => claim.kind === 'human' && isCandidate(claim.seatIndex))
    .toSorted(
      (left, right) =>
        left.claimedAt.getTime() - right.claimedAt.getTime() || left.seatIndex - right.seatIndex,
    )[0];
  return oldest?.seatIndex ?? null;
}

export function selectResumedSeat(record: ActionRecord | undefined): SeatIndex | null {
  const action = record?.action;
  return action?.type === 'seat-resumed' ? action.seat : null;
}

export function selectReturningHost(table: TableFacts, resumedSeat: SeatIndex): SeatIndex | null {
  const creator = findOldestHumanClaim(table.seats, () => true);
  return resumedSeat === creator && table.hostSeat !== creator ? creator : null;
}

export function selectAbsentTakeover(record: ActionRecord | undefined): SeatIndex | null {
  const action = record?.action;
  return action?.type === 'seat-taken-over' && action.reason === 'absent' ? action.seat : null;
}
