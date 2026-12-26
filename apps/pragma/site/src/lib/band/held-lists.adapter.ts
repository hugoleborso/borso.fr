/** @DependsOnExternal browser-local-storage */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';

const HELD_LISTS_KEY = 'pragma.held-lists';
const SEPARATOR = ',';

// @FollowsBlueprint adapter-storage-keyed-by-record
export function readHeldLists(): BandCollectionName[] {
  const noted = deviceStorage.getItem(HELD_LISTS_KEY)?.split(SEPARATOR);
  return BAND_COLLECTION_NAMES.filter((name) => noted?.includes(name) === true);
}

export function noteHeldLists(names: readonly BandCollectionName[]): void {
  deviceStorage.setItem(HELD_LISTS_KEY, names.join(SEPARATOR));
}

export function forgetHeldLists(): void {
  deviceStorage.removeItem(HELD_LISTS_KEY);
}
