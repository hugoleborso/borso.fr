export interface ChangeOfList {
  readonly mutationId: number;
  readonly state: { readonly status: string };
}

const STATUSES_ON_SCREEN: ReadonlySet<string> = new Set(['pending', 'success']);

// @FollowsBlueprint core-decision
export function hasLaterChange(change: ChangeOfList, all: readonly ChangeOfList[]): boolean {
  const later = all.filter((other) => other.mutationId > change.mutationId);
  return later.some(({ state }) => STATUSES_ON_SCREEN.has(state.status));
}

export interface ReadState {
  readonly data: unknown;
  readonly dataUpdateCount: number;
}

export function isRolledBack(shown: ReadState, now: ReadState): boolean {
  return shown.data !== undefined && shown.dataUpdateCount !== now.dataUpdateCount;
}

export interface ReadingAgain {
  readonly changesInFlight: number;
  readonly areStale: readonly boolean[];
}

export function isReadAgain({ changesInFlight, areStale }: ReadingAgain): boolean {
  return changesInFlight === 0 && !areStale.includes(true);
}
