import {
  type DatabaseFactoryLike,
  readBrowserDatabase,
} from '@borso/shared/persistence/browser/record-store';
import type { EventLogMerge } from '@/lib/event-log.store';
import { reportTaggedError } from '@/observability/error-reporting.adapter';
import { readErrorTags } from '@/observability/error-reporting.core';

interface GameRecordSource<Row extends { id: string }> {
  readonly list: (factory: DatabaseFactoryLike | undefined) => Promise<Row[]>;
  readonly put: (factory: DatabaseFactoryLike | undefined, rows: readonly Row[]) => Promise<void>;
}

export interface GameRecordStore<Row extends { id: string }> {
  readonly readRequest: () => Promise<void>;
  readonly keep: (rows: readonly Row[]) => Promise<EventLogMerge>;
  readonly subscribe: (listener: () => void) => () => void;
  readonly read: () => readonly Row[];
}

function mergeById<Row extends { id: string }>(
  known: readonly Row[],
  added: readonly Row[],
): Row[] {
  return [...new Map([...known, ...added].map((row) => [row.id, row])).values()];
}

// @FollowsBlueprint external-store-module
export function createGameRecordStore<Row extends { id: string }>(
  source: GameRecordSource<Row>,
): GameRecordStore<Row> {
  const store: { rows: readonly Row[]; pendingLoad: Promise<void> | undefined } = {
    rows: [],
    pendingLoad: undefined,
  };
  const listeners = new Set<() => void>();

  function replaceRows(rows: readonly Row[]): void {
    store.rows = rows;
    for (const listener of listeners) listener();
  }

  async function load(): Promise<void> {
    try {
      const stored = await source.list(readBrowserDatabase());
      replaceRows(mergeById(stored, store.rows));
    } catch (error) {
      reportTaggedError(error, readErrorTags(error));
    }
  }

  return {
    readRequest: () => {
      store.pendingLoad ??= load();
      return store.pendingLoad;
    },
    keep: async (rows) => {
      if (rows.length === 0) return 'stored';
      replaceRows(mergeById(store.rows, rows));
      try {
        await source.put(readBrowserDatabase(), rows);
        return 'stored';
      } catch (error) {
        reportTaggedError(error, readErrorTags(error));
        return 'in-memory-only';
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    read: () => store.rows,
  };
}
