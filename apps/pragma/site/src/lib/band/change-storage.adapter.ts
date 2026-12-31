/** @DependsOnExternal browser-indexeddb */

import type { StorageAdapter } from '@tanstack/offline-transactions';
import type { DatabaseFactoryLike } from '@borso/shared/persistence/browser/record-store';
import { openKeptRecords } from './kept-records.adapter';
import { type ChangeRecord, readChangeRecords } from './kept-records.core';
import { fillStoredChange } from './waiting-changes.core';

const RECORDS = { databaseName: 'pragma-changes', storeName: 'changes', keyPath: 'key' } as const;

export interface StorageFailure {
  readonly kind: 'not-kept' | 'not-read';
  readonly key: string | null;
  readonly error: unknown;
}

export interface ChangeStorageSettings {
  readonly factory: DatabaseFactoryLike | undefined;
  readonly memberId: string;
  readonly report: (failure: StorageFailure) => void;
  readonly onStored: (key: string, isOnDisk: boolean) => void;
  readonly onListed: (records: readonly ChangeRecord[]) => void;
  readonly onWritten: () => void;
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export function openChangeStorage({
  factory,
  memberId,
  report,
  onStored,
  onListed,
  onWritten,
}: ChangeStorageSettings): StorageAdapter {
  const disk = openKeptRecords(factory, RECORDS);
  const known = new Map<string, ChangeRecord>();
  const onlyInMemory = new Set<string>();

  function nextSequence(): number {
    return Math.max(0, ...[...known.values()].map(({ sequence }) => sequence)) + 1;
  }

  async function readDisk(): Promise<void> {
    const outcome = await disk.list();
    const isUnread = outcome.kind === 'refused';
    if (isUnread) {
      report({ kind: 'not-read', key: null, error: outcome.error });
      return;
    }
    const inMemory = [...known.values()].filter(({ key }) => onlyInMemory.has(key));
    known.clear();
    const onDisk = readChangeRecords(outcome.records, memberId).map((record) => ({
      ...record,
      text: fillStoredChange(record.text),
    }));
    for (const record of [...onDisk, ...inMemory]) known.set(record.key, record);
    onListed([...known.values()]);
  }

  async function forget(key: string): Promise<void> {
    known.delete(key);
    onlyInMemory.delete(key);
    onListed([...known.values()]);
    await disk.remove(key);
    onWritten();
  }

  return {
    get: (key) => Promise.resolve(known.get(key)?.text ?? null),
    set: async (key, text) => {
      const sequence = known.get(key)?.sequence ?? nextSequence();
      const record = { key, memberId, sequence, text };
      known.set(key, record);
      onListed([...known.values()]);
      const outcome = await disk.put(record);
      const isKept = outcome.kind === 'done';
      if (isKept) {
        onlyInMemory.delete(key);
      } else {
        const isReported = onlyInMemory.has(key);
        onlyInMemory.add(key);
        if (!isReported) report({ kind: 'not-kept', key, error: outcome.error });
      }
      onStored(key, isKept);
      onWritten();
    },
    delete: forget,
    keys: async () => {
      await readDisk();
      const inOrder = [...known.values()].toSorted((left, right) => left.sequence - right.sequence);
      return inOrder.map(({ key }) => key);
    },
    clear: async () => {
      await Promise.all([...known.keys()].map(forget));
    },
  };
}
