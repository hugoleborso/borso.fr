import { useSyncExternalStore } from 'react';

const WIDE_TABLE_QUERY = '(min-width: 64rem)';
const CHANGE_EVENT = 'change';

function findWideTableQuery(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(WIDE_TABLE_QUERY) : null;
}

function subscribeToWideTable(onStoreChange: () => void): () => void {
  const mediaQuery = findWideTableQuery();
  mediaQuery?.addEventListener(CHANGE_EVENT, onStoreChange);
  return () => mediaQuery?.removeEventListener(CHANGE_EVENT, onStoreChange);
}

function isWindowWide(): boolean {
  return findWideTableQuery()?.matches ?? false;
}

// @FollowsBlueprint hook-external-store
export function useIsWideTable(): boolean {
  return useSyncExternalStore(subscribeToWideTable, isWindowWide);
}
