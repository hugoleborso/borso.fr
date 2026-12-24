import { useSyncExternalStore } from 'react';

const WIDE_SCREEN_QUERY = '(width >= 64rem)';

function subscribeToWidth(onStoreChange: () => void): () => void {
  const query = window.matchMedia(WIDE_SCREEN_QUERY);
  query.addEventListener('change', onStoreChange);
  return () => {
    query.removeEventListener('change', onStoreChange);
  };
}

function isWideScreen(): boolean {
  return window.matchMedia(WIDE_SCREEN_QUERY).matches;
}

// @FollowsBlueprint hook-external-store
export function useIsWideScreen(): boolean {
  return useSyncExternalStore(subscribeToWidth, isWideScreen, isWideScreen);
}
