import type { SeatView } from '@domain/views/seat-view.types';
import { selectOwnSeat } from './game-screen.core';

// @FollowsBlueprint core-view-projection
export function readDecisionMoment(view: SeatView): string {
  const own = selectOwnSeat(view);
  const open = view.pending.find((decision) => decision.seat === own);
  const delay = view.deadlines.find(
    (deadline) => deadline.kind === 'turn-timer' && deadline.seat === own,
  );
  const lasting = { ...open, count: null, victims: null, cities: null };
  return JSON.stringify([view.turn?.number, view.turn?.buildWindow?.seat, delay?.at, lasting]);
}
