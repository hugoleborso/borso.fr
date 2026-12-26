import { useSyncExternalStore } from 'react';

export const WIDE_BOARD_QUERY = '(width >= 64rem) or ((width >= 35rem) and (height < 30rem))';

function subscribeToWidth(onStoreChange: () => void): () => void {
  const query = window.matchMedia(WIDE_BOARD_QUERY);
  query.addEventListener('change', onStoreChange);
  return () => {
    query.removeEventListener('change', onStoreChange);
  };
}

function isWideBoard(): boolean {
  return window.matchMedia(WIDE_BOARD_QUERY).matches;
}

// @FollowsBlueprint hook-external-store
export function useIsWideBoard(): boolean {
  return useSyncExternalStore(subscribeToWidth, isWideBoard, isWideBoard);
}
