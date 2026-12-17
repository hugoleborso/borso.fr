import { loopDurationMs } from './race-clock.core';
import type { FastestLapEntry, RaceClockTiming, StandingsPunch } from './standings.types';

interface CandidateEntry {
  readonly runnerSlug: string;
  readonly durationMs: number;
}

// @FollowsBlueprint core-projection
export function fastestLap(
  timing: Pick<RaceClockTiming, 'startsAt' | 'intervalMinutes'>,
  punches: readonly Pick<StandingsPunch, 'runnerSlug' | 'loopIndex' | 'finishedAt' | 'voidedAt'>[],
): readonly FastestLapEntry[] {
  const candidates = punches
    .filter((punch) => punch.voidedAt === null)
    .map((punch) => ({
      runnerSlug: punch.runnerSlug,
      durationMs: loopDurationMs(timing, punch),
    }))
    .filter((candidate): candidate is CandidateEntry => candidate.durationMs !== null);

  const minimumDurationMs = candidates.reduce(
    (current, candidate) => Math.min(current, candidate.durationMs),
    Number.POSITIVE_INFINITY,
  );

  const seenSlugs = new Set<string>();
  const laps: FastestLapEntry[] = [];
  for (const candidate of candidates) {
    if (candidate.durationMs !== minimumDurationMs) continue;
    if (seenSlugs.has(candidate.runnerSlug)) continue;
    seenSlugs.add(candidate.runnerSlug);
    laps.push({ runnerSlug: candidate.runnerSlug, durationMs: candidate.durationMs });
  }
  return laps;
}
