export interface SentChange {
  readonly error: unknown;
  readonly isError: boolean;
  readonly reset: () => void;
}

export interface NoticedFailures {
  readonly noteStart: (change: object) => void;
  readonly noteFailure: (change: object, error: unknown) => void;
  readonly selectChangeFailure: (changes: readonly Pick<SentChange, 'error'>[]) => unknown;
}

// @FollowsBlueprint utils-pure-module
export function createNoticedFailures(readNoticeKeys: () => readonly string[]): NoticedFailures {
  const keysAtStart = new WeakMap<object, ReadonlySet<string>>();
  const claimedKeys = new Set<string>();
  const noticed = new Set<unknown>();
  return {
    noteStart: (change) => {
      keysAtStart.set(change, new Set(readNoticeKeys()));
    },
    noteFailure: (change, error) => {
      const knownAtStart = keysAtStart.get(change);
      const ownKey = readNoticeKeys().find(
        (key) => knownAtStart?.has(key) !== true && !claimedKeys.has(key),
      );
      if (ownKey === undefined) return;
      claimedKeys.add(ownKey);
      noticed.add(error);
    },
    selectChangeFailure: (changes) => {
      const failed = changes.find(({ error }) => error !== null && !noticed.has(error));
      return failed?.error ?? null;
    },
  };
}

export function forgetFailures(changes: readonly SentChange[]): void {
  for (const change of changes) {
    if (change.isError) change.reset();
  }
}
