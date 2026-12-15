import { MINIMUM_INTERVAL_MINUTES } from '@domain/edition-limits.core';
import type { RaceEditionDto, RankedRunnerDto } from '../../lib/race.types';

const MINUTES_TO_MS = 60_000;
const FIRST_LOOP_INDEX = 1;

export const MINIMUM_BAR_FRACTION = 0.35;

export type LoopTiming = Pick<RaceEditionDto, 'startsAt' | 'intervalMinutes'>;

export interface FinishedLoop {
  readonly loopIndex: number;
  readonly finishedAt: string;
  readonly voidedAt: string | null;
}

export interface LoopSplit {
  readonly loopIndex: number;
  readonly finishedAt: string;
  readonly durationMs: number;
  readonly barFraction: number;
  readonly isBest: boolean;
}

export interface RunnerSplits {
  readonly splits: readonly LoopSplit[];
  readonly bestMs: number | null;
  readonly averageMs: number | null;
}

export interface LoopArrival {
  readonly arrivalMs: number;
  readonly marginMs: number;
}

function intervalMsOf(timing: LoopTiming): number {
  return Math.max(timing.intervalMinutes, MINIMUM_INTERVAL_MINUTES) * MINUTES_TO_MS;
}

export function loopStartMs(timing: LoopTiming, loopIndex: number): number {
  return (
    new Date(timing.startsAt).getTime() + (loopIndex - FIRST_LOOP_INDEX) * intervalMsOf(timing)
  );
}

export function currentLoopIndex(timing: LoopTiming, nowMs: number): number {
  const elapsedMs = Math.max(0, nowMs - new Date(timing.startsAt).getTime());
  return Math.floor(elapsedMs / intervalMsOf(timing)) + FIRST_LOOP_INDEX;
}

export function measureLoopFromTopMs(
  timing: LoopTiming,
  loopIndex: number,
  finishedAt: string,
): number {
  return new Date(finishedAt).getTime() - loopStartMs(timing, loopIndex);
}

function barFractionOf(durationMs: number, bestMs: number, intervalMs: number): number {
  const spreadMs = intervalMs - bestMs;
  if (spreadMs <= 0) return 1;
  const speed = Math.min(1, Math.max(0, (intervalMs - durationMs) / spreadMs));
  return MINIMUM_BAR_FRACTION + (1 - MINIMUM_BAR_FRACTION) * speed;
}

// @FollowsBlueprint core-view-projection
export function summariseRunnerSplits(
  timing: LoopTiming,
  finishedLoops: readonly FinishedLoop[],
): RunnerSplits {
  const timed = finishedLoops
    .filter((loop) => loop.voidedAt === null)
    .map((loop) => ({
      loopIndex: loop.loopIndex,
      finishedAt: loop.finishedAt,
      durationMs: measureLoopFromTopMs(timing, loop.loopIndex, loop.finishedAt),
    }))
    .toSorted((left, right) => right.loopIndex - left.loopIndex);
  if (timed.length === 0) return { splits: [], bestMs: null, averageMs: null };
  const durations = timed.map((loop) => loop.durationMs);
  const bestMs = Math.min(...durations);
  const totalMs = durations.reduce((sum, duration) => sum + duration, 0);
  return {
    splits: timed.map((loop) => ({
      ...loop,
      barFraction: barFractionOf(loop.durationMs, bestMs, intervalMsOf(timing)),
      isBest: loop.durationMs === bestMs,
    })),
    bestMs,
    averageMs: Math.round(totalMs / timed.length),
  };
}

// @FollowsBlueprint core-view-projection
export function projectLoopArrival(
  timing: LoopTiming,
  entry: RankedRunnerDto,
  nowMs: number,
): LoopArrival | null {
  if (entry.status.kind !== 'in-race') return null;
  const runningLoop = currentLoopIndex(timing, nowMs);
  if (entry.status.lastLoop >= runningLoop) return null;
  const startMs = loopStartMs(timing, runningLoop);
  const arrivalMs = startMs + (entry.lastLoopDurationMs ?? intervalMsOf(timing));
  return { arrivalMs, marginMs: startMs + intervalMsOf(timing) - arrivalMs };
}
