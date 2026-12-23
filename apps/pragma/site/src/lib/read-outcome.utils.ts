export interface ScreenRead {
  readonly data: unknown;
  readonly isLoading: boolean;
}

export type ReadOutcome = 'loading' | 'unread' | 'read';

// @FollowsBlueprint utils-pure-module
export function selectReadOutcome(reads: readonly ScreenRead[]): ReadOutcome {
  const missing = reads.filter((read) => read.data === undefined);
  if (missing.length === 0) return 'read';
  return missing.some((read) => read.isLoading) ? 'loading' : 'unread';
}
