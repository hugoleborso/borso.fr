import type { LoopPunch } from '../punch/punch.types';

const MAX_SLUG_LENGTH = 64;
const DIACRITIC_PATTERN = /[̀-ͯ]/g;
const NON_SLUG_PATTERN = /[^a-z0-9]+/g;
const TRIM_DASH_PATTERN = /^-+|-+$/g;

// @FollowsBlueprint core-decision
export function slugifyDisplayName(displayName: string): string {
  const lowered = displayName.toLowerCase();
  const decomposed = lowered.normalize('NFD').replace(DIACRITIC_PATTERN, '');
  const dashed = decomposed.replace(NON_SLUG_PATTERN, '-').replace(TRIM_DASH_PATTERN, '');
  return dashed.slice(0, MAX_SLUG_LENGTH);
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
