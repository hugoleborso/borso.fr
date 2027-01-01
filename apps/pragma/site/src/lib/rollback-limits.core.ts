import { isBandDataQuery } from '../components/organisms/session-gate.core';

export interface CachedRead {
  readonly queryKey: readonly unknown[];
}

// @FollowsBlueprint core-decision
export function isBandReadPutBack(read: CachedRead, shown: ReadonlySet<CachedRead>): boolean {
  return !shown.has(read) && isBandDataQuery(read.queryKey);
}
