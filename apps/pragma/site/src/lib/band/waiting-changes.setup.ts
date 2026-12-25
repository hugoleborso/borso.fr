import { createListeners } from '../listeners.utils';
import type { ChangeRecord } from './kept-records.core';
import type { StorageFailure } from './change-storage.adapter';
import { countWaiting, LATE_CHECK_AFTER_MS, readStoredChange } from './waiting-changes.core';

export interface WaitingChanges {
  readonly noteStored: (records: readonly ChangeRecord[]) => void;
  readonly noteMade: (id: string, madeAt: number) => void;
  readonly forgetMade: (id: string) => void;
  readonly count: (isOnline: boolean) => number;
  readonly onChange: (listener: () => void) => () => void;
}

// @FollowsBlueprint machine-singleton
export function createWaitingChanges(
  knownCollections: ReadonlySet<string>,
  report: (failure: StorageFailure) => void,
): WaitingChanges {
  const news = createListeners<null>();
  const tell = (): void => news.emit(null);
  const made = new Map<string, number>();
  const reportedKeys = new Set<string>();
  let stored: ReadonlyMap<string, number> = new Map();

  function reportUnreadable(key: string): void {
    if (reportedKeys.has(key)) return;
    reportedKeys.add(key);
    report({ kind: 'not-read', key, error: new Error('unreadable-change') });
  }

  return {
    noteStored: (records) => {
      stored = new Map(
        records.flatMap(({ key, text }) => {
          const change = readStoredChange(text, knownCollections);
          if (change === null) reportUnreadable(key);
          return change === null ? [] : [[change.id, change.madeAt] as const];
        }),
      );
      tell();
    },
    noteMade: (id, madeAt) => {
      made.set(id, madeAt);
      tell();
      setTimeout(tell, LATE_CHECK_AFTER_MS);
    },
    forgetMade: (id) => {
      made.delete(id);
      tell();
    },
    count: (isOnline) => countWaiting(new Map([...stored, ...made]), { isOnline, now: Date.now() }),
    onChange: news.add,
  };
}
