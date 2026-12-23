import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { useSyncExternalStore } from 'react';
import { composeInstallDismissal, isInstallDismissed } from './install-dismissal.core';

const STORAGE_KEY = 'mois-des-darons.install-dismissal';

const listeners = new Set<() => void>();
const store = { isDismissed: isInstallDismissed(deviceStorage.getItem(STORAGE_KEY)) };

function subscribe(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

function wasDismissed(): boolean {
  return store.isDismissed;
}

// @FollowsBlueprint persisted-store-module
export function useIsInstallDismissed(): boolean {
  return useSyncExternalStore(subscribe, wasDismissed, wasDismissed);
}

export function storeInstallDismissal(): void {
  store.isDismissed = true;
  deviceStorage.setItem(STORAGE_KEY, composeInstallDismissal());
  listeners.forEach((listener) => listener());
}
