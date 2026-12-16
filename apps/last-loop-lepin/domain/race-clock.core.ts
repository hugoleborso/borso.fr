import type { RaceClockTiming, StandingsPunch } from './standings.types';

const MILLISECONDS_PER_MINUTE = 60_000;

type LoopStartTiming = Pick<RaceClockTiming, 'startsAt' | 'intervalMinutes'>;

type TimedPunch = Pick<StandingsPunch, 'loopIndex' | 'finishedAt'>;

export function loopIndexAt(timing: LoopStartTiming, now: Date): number {
  if (now.getTime() <= timing.startsAt.getTime()) return 0;
  const intervalMs = timing.intervalMinutes * MILLISECONDS_PER_MINUTE;
  const elapsedMs = now.getTime() - timing.startsAt.getTime();
  return Math.floor(elapsedMs / intervalMs) + 1;
}

// @FollowsBlueprint core-decision
export function isRaceEndReached(timing: Pick<RaceClockTiming, 'endsAt'>, now: Date): boolean {
  return now.getTime() >= timing.endsAt.getTime();
}

export function totalHourlyTops(timing: RaceClockTiming): number {
  const totalMinutes =
    (timing.endsAt.getTime() - timing.startsAt.getTime()) / MILLISECONDS_PER_MINUTE;
  return Math.max(0, Math.floor(totalMinutes / timing.intervalMinutes));
}

export function hourlyTopOfLoopMs(timing: LoopStartTiming, loopIndex: number): number {
  const intervalMs = timing.intervalMinutes * MILLISECONDS_PER_MINUTE;
  return timing.startsAt.getTime() + (loopIndex - 1) * intervalMs;
}

export function loopDurationMs(timing: LoopStartTiming, punch: TimedPunch): number | null {
  const elapsedSinceOwnHourlyTop =
    punch.finishedAt.getTime() - hourlyTopOfLoopMs(timing, punch.loopIndex);
  return elapsedSinceOwnHourlyTop >= 0 ? elapsedSinceOwnHourlyTop : null;
}

export function lastLoopDurationMs(
  timing: LoopStartTiming,
  runnerSlug: string,
  punches: readonly Pick<StandingsPunch, 'runnerSlug' | 'loopIndex' | 'finishedAt' | 'voidedAt'>[],
): number | null {
  const punchesInLoopOrder = punches
    .filter((punch) => punch.runnerSlug === runnerSlug && punch.voidedAt === null)
    .toSorted((left, right) => left.loopIndex - right.loopIndex);
  const deepestPunch = punchesInLoopOrder.at(-1);

  if (deepestPunch === undefined) return null;
  return loopDurationMs(timing, deepestPunch);
}
