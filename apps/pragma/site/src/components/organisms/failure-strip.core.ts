/** @Feature shell */

import type { FailedReadKey } from '../../lib/failure-notice.core';

export type FailurePlace = 'over-page' | 'in-scene';

export interface FailureStripFacts {
  readonly place: FailurePlace;
  readonly isSceneTelling: boolean;
  readonly failedReadKey: string | null;
  readonly failedChangeKey: string | null;
  readonly refusedCount: number;
}

// @FollowsBlueprint core-decision
export function isFailureStripShown(facts: FailureStripFacts): boolean {
  if (facts.isSceneTelling && facts.place === 'over-page') return false;
  return facts.failedReadKey !== null || facts.failedChangeKey !== null || facts.refusedCount > 0;
}

const EXIT_BY_FAILED_READ = {
  'common.newVersion': 'crash.reload',
  'common.readFailed': 'common.readAgain',
  'common.readGone': null,
} as const satisfies Readonly<Record<FailedReadKey, string | null>>;

export function selectFailedReadExit(failedReadKey: FailedReadKey) {
  return EXIT_BY_FAILED_READ[failedReadKey];
}
