import type { SeatIndex } from '@domain/game-settings.types';
import { findOldestHumanClaim, type SeatClaim } from '../realtime/presence.core';

export interface LobbyLeave {
  readonly isClosing: boolean;
  readonly heir: SeatIndex | null;
}

const FREE_SEAT: LobbyLeave = { isClosing: false, heir: null };
const CLOSE: LobbyLeave = { isClosing: true, heir: null };

interface LobbyTable {
  readonly hostSeat: SeatIndex;
  readonly seats: readonly SeatClaim[];
}

// @FollowsBlueprint core-decision
export function decideLobbyLeave(table: LobbyTable, leavingSeat: SeatIndex): LobbyLeave {
  if (leavingSeat !== table.hostSeat) return FREE_SEAT;
  const heir = findOldestHumanClaim(table.seats, (seat) => seat !== leavingSeat);
  return heir === null ? CLOSE : { isClosing: false, heir };
}
