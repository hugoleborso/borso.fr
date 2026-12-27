import { MAXIMUM_RUNNER_SLUG_LENGTH } from '@domain/runner-limits.core';
import type { LoopPunch } from '../punch/punch.types';
import type { RunnerKind } from './runner.types';

const DIACRITIC_PATTERN = /[̀-ͯ]/g;
const NON_SLUG_PATTERN = /[^a-z0-9]+/g;
const TRIM_DASH_PATTERN = /^-+|-+$/g;

// @FollowsBlueprint core-decision
export function slugifyDisplayName(displayName: string): string {
  const lowered = displayName.toLowerCase();
  const decomposed = lowered.normalize('NFD').replace(DIACRITIC_PATTERN, '');
  const dashed = decomposed.replace(NON_SLUG_PATTERN, '-').replace(TRIM_DASH_PATTERN, '');
  return dashed.slice(0, MAXIMUM_RUNNER_SLUG_LENGTH);
}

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

const FALLBACK_RUNNER_SLUG = 'runner';
const FIRST_SLUG_SUFFIX = 2;

export function listRunnerSlugCandidates(displayName: string, count: number): readonly string[] {
  const base = slugifyDisplayName(displayName) || FALLBACK_RUNNER_SLUG;
  return Array.from({ length: count }, (_unused, index) => {
    if (index === 0) return base;
    const ending = `-${index - 1 + FIRST_SLUG_SUFFIX}`;
    return `${base.slice(0, MAXIMUM_RUNNER_SLUG_LENGTH - ending.length)}${ending}`;
  });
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
