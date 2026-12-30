import type { BandCollectionName } from '@domain/read-group.core';

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1_000;
const SERVER_ERROR_STATUS = 500;

export type BandAlert =
  | {
      readonly kind: 'set-aside' | 'refused-after-restart';
      readonly request: string;
      readonly status: number;
    }
  | { readonly kind: 'overdue'; readonly request: string }
  | { readonly kind: 'opened-empty'; readonly collections: readonly BandCollectionName[] };

export interface RefusalToJudge {
  readonly request: string;
  readonly status: number;
  readonly isRestored: boolean;
  readonly isNeverSent: boolean;
}

// @FollowsBlueprint core-decision
export function selectRefusalAlert(refusal: RefusalToJudge): BandAlert | null {
  const { request, status, isRestored, isNeverSent } = refusal;
  if (status === SERVER_ERROR_STATUS) return { kind: 'set-aside', request, status };
  return isRestored || isNeverSent ? { kind: 'refused-after-restart', request, status } : null;
}

export interface WaitingSince {
  readonly madeAt: number;
  readonly isOverdueReported: boolean;
}

// @FollowsBlueprint core-decision
export function isNewlyOverdue({ madeAt, isOverdueReported }: WaitingSince, now: number): boolean {
  return !isOverdueReported && now - madeAt > DAY_IN_MILLISECONDS;
}

// @FollowsBlueprint core-decision
export function selectLostLists(
  heldBefore: readonly BandCollectionName[],
  heldNow: readonly BandCollectionName[],
): BandCollectionName[] {
  return heldBefore.filter((name) => !heldNow.includes(name));
}
