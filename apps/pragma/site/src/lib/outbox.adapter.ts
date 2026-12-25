/**
 * @DependsOnExternal browser-indexeddb
 * @DependsOnExternal browser-web-locks
 */

import { type DatabaseFactoryLike, openRecordStore } from './indexed-records.adapter';
import { type KeptChange, readStoredChanges } from './outbox.core';

export type KeepOutcome =
  | { readonly kind: 'kept' }
  | { readonly kind: 'not-kept'; readonly error: unknown };

export type StoredChanges =
  | { readonly kind: 'read'; readonly changes: readonly KeptChange[] }
  | { readonly kind: 'not-read'; readonly error: unknown };

export interface OutboxStorage {
  readonly list: () => Promise<StoredChanges>;
  readonly save: (change: KeptChange) => Promise<KeepOutcome>;
  readonly remove: (key: string) => Promise<boolean>;
}

const RECORDS = { databaseName: 'pragma-outbox', storeName: 'changes', keyPath: 'key' } as const;
const LONGEST_STORAGE_WAIT_MS = 2_000;
const LOCK_PREFIX = 'pragma-outbox:';

function withinDeadline<Result>(operation: Promise<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('indexeddb-did-not-answer')),
      LONGEST_STORAGE_WAIT_MS,
    );
    void operation.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export function openOutboxStorage(factory: DatabaseFactoryLike): OutboxStorage {
  let records = openRecordStore(factory, RECORDS);
  return {
    list: async () => {
      try {
        const changes = readStoredChanges(await withinDeadline(records.list()));
        return { kind: 'read', changes };
      } catch (error) {
        records = openRecordStore(factory, RECORDS);
        return { kind: 'not-read', error };
      }
    },
    save: async (change) => {
      try {
        await withinDeadline(records.put(change));
        return { kind: 'kept' };
      } catch (error) {
        return { kind: 'not-kept', error };
      }
    },
    remove: async (key) => {
      try {
        await withinDeadline(records.remove(key));
        return true;
      } catch {
        return false;
      }
    },
  };
}

function createAbsentStorage(): OutboxStorage {
  return {
    list: () => Promise.resolve({ kind: 'read', changes: [] }),
    save: () => Promise.resolve({ kind: 'not-kept', error: new Error('indexeddb-absent') }),
    remove: () => Promise.resolve(true),
  };
}

export function readBrowserOutboxStorage(): OutboxStorage {
  if (typeof indexedDB === 'undefined') return createAbsentStorage();
  return openOutboxStorage(indexedDB);
}

export type RunExclusively = <Result>(name: string, task: () => Promise<Result>) => Promise<Result>;

export const runInOneTab: RunExclusively = async (name, task) => {
  if (!('locks' in navigator)) return await task();
  return await navigator.locks.request(`${LOCK_PREFIX}${name}`, task);
};
