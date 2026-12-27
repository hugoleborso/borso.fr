/** @DependsOnExternal browser-local-storage */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import {
  type Collection,
  createCollection,
  getActiveTransaction,
  localStorageCollectionOptions,
} from '@tanstack/react-db';
import { type BandRows, fillFieldsAddedSince } from './band-lists.core';
import {
  readRefusedChanges,
  type RefusedChange,
  selectCarriedChanges,
} from './refused-changes.core';

const STORAGE_KEY = 'pragma.refused-changes';

export interface RefusedChanges {
  readonly collection: Collection<RefusedChange, string>;
  readonly listOf: (memberId: string) => RefusedChange[];
  readonly add: (change: RefusedChange) => Promise<boolean>;
  readonly drop: (key: string) => void;
  readonly close: () => void;
}

// @FollowsBlueprint machine-singleton
export function openRefusedChanges(): RefusedChanges {
  const collection = createCollection(
    localStorageCollectionOptions({
      id: 'refusedChanges',
      storageKey: STORAGE_KEY,
      storage: deviceStorage,
      getKey: (change: RefusedChange) => change.key,
    }),
  );
  const staying = collection.subscribeChanges(() => undefined);
  const drop = (key: string): void => {
    const isListed = collection.has(key);
    if (isListed) collection.delete(key);
  };
  return {
    collection,
    listOf: (memberId) => readRefusedChanges(collection.toArray, memberId),
    add: async (change) => {
      drop(change.key);
      await collection.insert(change).when('settled');
      return deviceStorage.getItem(STORAGE_KEY)?.includes(JSON.stringify(change.key)) === true;
    },
    drop,
    close: () => {
      staying.unsubscribe();
      void collection.cleanup({ dependents: true }).catch(() => undefined);
    },
  };
}

export function showRefusedAgain(
  rowsByName: ReadonlyMap<string, BandRows>,
  { mutations }: RefusedChange,
): void {
  for (const mutation of mutations) {
    const modified = fillFieldsAddedSince(mutation.collection, mutation.modified);
    rowsByName.get(mutation.collection)?.show({ ...mutation, modified });
  }
  const redrawn = getActiveTransaction();
  redrawn?.applyMutations(
    redrawn.mutations.map((shown) => ({
      ...shown,
      changes: selectCarriedChanges(shown, mutations),
    })),
  );
}
