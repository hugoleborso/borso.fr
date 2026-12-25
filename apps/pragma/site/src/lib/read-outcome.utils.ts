export interface ScreenRead {
  readonly data: unknown;
  readonly isLoading: boolean;
  readonly errorUpdateCount: number;
}

export type ReadOutcome = 'loading' | 'unread' | 'read';

// @FollowsBlueprint utils-pure-module
export function selectReadOutcome(reads: readonly ScreenRead[]): ReadOutcome {
  const missing = reads.filter((read) => read.data === undefined);
  if (missing.length === 0) return 'read';
  const isFirstTry = missing.some((read) => read.isLoading && read.errorUpdateCount === 0);
  return isFirstTry ? 'loading' : 'unread';
}
