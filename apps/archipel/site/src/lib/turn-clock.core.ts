import type { Deadline } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { selectOwnSeat } from './game-screen.core';

const TURN_CLOCKS: ReadonlySet<Deadline['kind']> = new Set<Deadline['kind']>([
  'turn-timer',
  'build-window',
  'trade-expiry',
]);
const URGENT_SECONDS = 10;
const RUSH_CLOCKS: ReadonlySet<Deadline['kind']> = new Set<Deadline['kind']>(['rush-roll']);

// @FollowsBlueprint core-decision
export function selectActiveDeadline(view: SeatView): string | null {
  const clocks = view.rush === null ? TURN_CLOCKS : RUSH_CLOCKS;
  const deadline = view.deadlines.find((candidate) => clocks.has(candidate.kind));
  return deadline?.at ?? null;
}

export function selectAwaySince(view: SeatView): string | null {
  const own = selectOwnSeat(view);
  const controller = view.seats.find((seat) => seat.seat === own)?.controller;
  return controller?.kind === 'taken-over' ? controller.since : null;
}

export function isClockUrgent(seconds: number | null): boolean {
  return seconds !== null && seconds < URGENT_SECONDS;
}
