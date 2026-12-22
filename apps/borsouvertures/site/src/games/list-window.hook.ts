import { useSyncExternalStore } from 'react';
import { type ListWindow, selectFirstVisibleRow, selectListWindow } from './list-window.core';

function subscribeToScroll(onChange: () => void): () => void {
  window.addEventListener('scroll', onChange, { passive: true });
  window.addEventListener('resize', onChange);
  return () => {
    window.removeEventListener('scroll', onChange);
    window.removeEventListener('resize', onChange);
  };
}

// @FollowsBlueprint hook-external-store
export function useListWindow(list: HTMLElement | null, rowCount: number): ListWindow {
  const firstVisibleRow = useSyncExternalStore(subscribeToScroll, () =>
    selectFirstVisibleRow(list?.getBoundingClientRect(), rowCount),
  );
  return selectListWindow(firstVisibleRow, rowCount);
}
