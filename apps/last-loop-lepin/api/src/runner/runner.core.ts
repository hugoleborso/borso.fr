import { buildRunnerSlug } from '@domain/runner-slug.core';
import type { LoopPunch } from '../punch/punch.types';
import type { RunnerKind } from './runner.types';

export function elapsedSinceRaceStartMs(
  runnerSlug: string,
  raceStart: Date,
  punches: readonly LoopPunch[],
): number {
  const startMs = raceStart.getTime();
  return punches
    .filter((punch) => punch.runnerSlug === runnerSlug && punch.voidedAt === null)
    .reduce((accumulator, punch) => Math.max(accumulator, punch.finishedAt.getTime() - startMs), 0);
}

export function listRunnerSlugCandidates(displayName: string, count: number): readonly string[] {
  return Array.from({ length: count }, (_unused, index) => buildRunnerSlug(displayName, index + 1));
}

// @FollowsBlueprint core-decision
export function selectLowestFreeBib(
  claimedBibs: readonly number[],
  firstBib: number,
  lastBib: number,
): number | null {
  const claimed = new Set(claimedBibs);
  const free = Array.from({ length: lastBib - firstBib + 1 }, (_unused, index) => firstBib + index);
  return free.find((bib) => !claimed.has(bib)) ?? null;
}

// @FollowsBlueprint core-decision
export function narrowRunnerKind(raw: string | null): RunnerKind | null {
  if (raw === 'solo' || raw === 'relay') return raw;
  return null;
}
