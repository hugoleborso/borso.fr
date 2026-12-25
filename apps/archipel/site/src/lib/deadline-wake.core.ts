import type { SeatIndex } from '@domain/game-settings.types';
import type { Deadline } from '@domain/game-state.types';
import { type ControlledTable, listTakeoverDeadlines } from '@domain/rules/deadline.core';
import type { SeatAbsence, TableSeat } from '@domain/views/live-message.types';
import type { Viewer } from '@domain/views/seat-view.types';

export const WAKE_STAGGER_MILLISECONDS = 600;
export const WAKE_RETRY_MILLISECONDS = 1_000;
export const MAXIMUM_WAKE_ATTEMPTS = 5;

export interface WakeInput {
  readonly revision: number;
  readonly deadlines: readonly Deadline[];
  readonly viewer: Viewer;
  readonly connectedSeats: readonly SeatIndex[];
  readonly table: readonly TableSeat[];
  readonly controls: ControlledTable;
  readonly absences: readonly SeatAbsence[];
}

export interface WakePlan {
  readonly key: string;
  readonly revision: number;
  readonly at: number;
}

function selectEarliestDeadline(deadlines: readonly Deadline[]): Deadline | null {
  return (
    deadlines.toSorted((left, right) => Date.parse(left.at) - Date.parse(right.at)).at(0) ?? null
  );
}

function listWakers(input: WakeInput): SeatIndex[] {
  const humans = new Set(
    input.table.filter((entry) => entry.kind === 'human').map((entry) => entry.seat),
  );
  return input.connectedSeats
    .filter((seat) => humans.has(seat))
    .toSorted((left, right) => left - right);
}

export function selectWakeRank(input: WakeInput): number {
  const wakers = listWakers(input);
  // Stryker disable next-line ConditionalExpression: equivalent, a spectator viewer has no seat, so the seat it would read is undefined and indexOf finds it nowhere, the same -1 as null.
  const ownSeat = input.viewer.kind === 'seat' ? input.viewer.seat : null;
  // Stryker disable next-line ConditionalExpression: equivalent, indexOf(null) finds no seat and answers -1 like the guard.
  const rank = ownSeat === null ? -1 : wakers.indexOf(ownSeat);
  return rank === -1 ? wakers.length : rank;
}

// @FollowsBlueprint core-decision
export function planWake(input: WakeInput): WakePlan | null {
  const deadline = selectEarliestDeadline([
    ...input.deadlines,
    ...listTakeoverDeadlines(input.controls, input.absences),
  ]);
  if (deadline === null) return null;
  const dueAt = Date.parse(deadline.at);
  return {
    key: `${input.revision}:${deadline.kind}:${deadline.at}`,
    revision: input.revision,
    at: dueAt + selectWakeRank(input) * WAKE_STAGGER_MILLISECONDS,
  };
}

export interface WakeAttempts {
  readonly key: string;
  readonly count: number;
  readonly lastAt: number;
}

export function countWake(
  plan: WakePlan,
  attempts: WakeAttempts | null,
  now: number,
): WakeAttempts {
  const count = attempts?.key === plan.key ? attempts.count : 0;
  return { key: plan.key, count: count + 1, lastAt: now };
}

export function waitBeforeWake(
  plan: WakePlan,
  attempts: WakeAttempts | null,
  now: number,
): number | null {
  if (attempts?.key !== plan.key) return Math.max(0, plan.at - now);
  if (attempts.count >= MAXIMUM_WAKE_ATTEMPTS) return null;
  return Math.max(0, attempts.lastAt + attempts.count * WAKE_RETRY_MILLISECONDS - now);
}
