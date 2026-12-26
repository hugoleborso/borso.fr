/** @Feature shell */

import { bandRowsStorage } from './band/band-rows.adapter';
import { forgetHeldLists } from './band/held-lists.adapter';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';

export const PERSISTED_CACHE_KEY = 'pragma.query-cache';

async function dropEveryCache(): Promise<void> {
  const keys = await caches.keys();
  await Promise.all(keys.map((key) => caches.delete(key)));
}

async function unregisterEveryWorker(): Promise<void> {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map((registration) => registration.unregister()));
}

export async function discardKeptReads(): Promise<void> {
  deviceStorage.removeItem(PERSISTED_CACHE_KEY);
  forgetHeldLists();
  await bandRowsStorage.removeItem(PERSISTED_CACHE_KEY);
}

// @FollowsBlueprint browser-clipboard-write
export function reload(): void {
  globalThis.location.reload();
}

// @FollowsBlueprint browser-clipboard-write
export async function discardCachesAndReload(): Promise<void> {
  await dropEveryCache().catch(() => undefined);
  await unregisterEveryWorker().catch(() => undefined);
  await discardKeptReads();
  reload();
}
