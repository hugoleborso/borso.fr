import type { PillTone } from '../atoms/Pill';

export function selectToggledRunner(
  openRunnerSlug: string | null,
  tappedRunnerSlug: string,
): string | null {
  if (openRunnerSlug === tappedRunnerSlug) return null;
  return tappedRunnerSlug;
}

export function countRunnerLoopFinishes(
  loopFinishes: readonly { readonly runnerSlug: string }[],
  runnerSlug: string,
): number {
  return loopFinishes.filter((loopFinish) => loopFinish.runnerSlug === runnerSlug).length;
}

// @FollowsBlueprint core-view-intent
export function selectPunchTone(voidedAt: string | null): PillTone {
  if (voidedAt === null) return 'in-race';
  return 'out';
}

const TIME_OF_DAY_PATTERN = /^(?<hours>[01]\d|2[0-3]):(?<minutes>[0-5]\d)$/;

// @FollowsBlueprint core-view-intent
export function buildCorrectedFinishedAt(
  originalFinishedAt: string,
  timeOfDay: string,
): string | null {
  const groups = TIME_OF_DAY_PATTERN.exec(timeOfDay)?.groups;
  if (groups === undefined) return null;
  const corrected = new Date(originalFinishedAt);
  corrected.setHours(Number(groups.hours), Number(groups.minutes), 0, 0);
  return corrected.toISOString();
}

export interface TimeDraft {
  readonly time: string;
  readonly seenFinishedAt: string;
}

export function selectSeenTime(
  draft: TimeDraft | null,
  storedFinishedAt: string,
  sentFinishedAt: string | null,
): string {
  const isOwnSaveStored = storedFinishedAt === sentFinishedAt;
  return draft === null || isOwnSaveStored ? storedFinishedAt : draft.seenFinishedAt;
}

export function dropDraftMadeOverAnotherTime(
  latest: TimeDraft | null,
  isRefusedAsChanged: boolean,
): TimeDraft | null {
  return isRefusedAsChanged ? null : latest;
}

export function keepLaterDraft(
  latest: TimeDraft | null,
  savedTime: string,
  savedFinishedAt: string,
): TimeDraft | null {
  if (latest === null || latest.time === savedTime) return null;
  return { time: latest.time, seenFinishedAt: savedFinishedAt };
}
