/** @DependsOnExternal browser-indexeddb */

import {
  type DatabaseFactoryLike,
  readBrowserDatabase,
} from '@borso/shared/persistence/browser/record-store';
import { createListeners } from '../listeners.utils';
import { openKeptRecords } from './kept-records.adapter';
import { findSavedText } from './kept-records.core';

const RECORDS = { databaseName: 'pragma-band-rows', storeName: 'rows', keyPath: 'key' } as const;

export interface BandRowsStorage {
  readonly getItem: (key: string) => Promise<string | null>;
  readonly setItem: (key: string, text: string) => Promise<void>;
  readonly removeItem: (key: string) => Promise<void>;
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export function openBandRowsStorage(
  factory: DatabaseFactoryLike | undefined,
  onSaved: () => void = () => undefined,
): BandRowsStorage {
  const records = openKeptRecords(factory, RECORDS);
  let isUnread = false;
  return {
    getItem: async (key) => {
      const outcome = await records.list();
      isUnread = outcome.kind === 'refused';
      return isUnread ? null : findSavedText(outcome.records, key);
    },
    setItem: async (key, text) => {
      if (isUnread) return;
      const outcome = await records.put({ key, text });
      const isSaved = outcome.kind === 'done';
      if (isSaved) onSaved();
    },
    removeItem: async (key) => {
      await records.remove(key);
      isUnread = false;
    },
  };
}

const savings = createListeners<null>();

export const onBandRowsSaved = savings.add;

const device: { storage?: BandRowsStorage } = {};

function openOnce(): BandRowsStorage {
  device.storage ??= openBandRowsStorage(readBrowserDatabase(), () => savings.emit(null));
  return device.storage;
}

export const bandRowsStorage: BandRowsStorage = {
  getItem: (key) => openOnce().getItem(key),
  setItem: (key, text) => openOnce().setItem(key, text),
  removeItem: (key) => openOnce().removeItem(key),
};

export type StorageKeeper = Pick<StorageManager, 'persist'>;

function readStorageKeeper(): StorageKeeper | undefined {
  return 'storage' in navigator ? navigator.storage : undefined;
}

export async function askToKeepStorage(
  keeper: StorageKeeper | undefined = readStorageKeeper(),
): Promise<void> {
  await keeper?.persist().catch(() => undefined);
}
