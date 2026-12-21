/** @DependsOnExternal browser-history */

import { useSyncExternalStore } from 'react';
import {
  canGoBackInHistory,
  composeScreenPath,
  type HistoryEntry,
  type NavigationSnapshot,
  readNavigationSnapshot,
  type Screen,
} from './navigation.core';

const POP_STATE_EVENT = 'popstate';
const listeners = new Set<() => void>();

let snapshot: NavigationSnapshot = readNavigationSnapshot(window.location, window.history.state, 0);

function refreshSnapshot(): void {
  snapshot = readNavigationSnapshot(window.location, window.history.state, snapshot.depth);
  listeners.forEach((listener) => listener());
}

function subscribeToNavigation(onStoreChange: () => void): () => void {
  const isFirstListener = listeners.size === 0;
  listeners.add(onStoreChange);
  if (isFirstListener) window.addEventListener(POP_STATE_EVENT, refreshSnapshot);
  return () => {
    listeners.delete(onStoreChange);
    if (listeners.size === 0) window.removeEventListener(POP_STATE_EVENT, refreshSnapshot);
  };
}

function readNavigation(): NavigationSnapshot {
  return snapshot;
}

export function navigateTo(screen: Screen): void {
  const entry: HistoryEntry = { depth: snapshot.depth + 1 };
  window.history.pushState(entry, '', composeScreenPath(screen));
  refreshSnapshot();
}

export function replaceWith(screen: Screen): void {
  const entry: HistoryEntry = { depth: snapshot.depth };
  window.history.replaceState(entry, '', composeScreenPath(screen));
  refreshSnapshot();
}

export function goBack(fallback: Screen): void {
  const isHistoryBehind = canGoBackInHistory(snapshot.depth);
  if (isHistoryBehind) {
    window.history.back();
    return;
  }
  replaceWith(fallback);
}

// @FollowsBlueprint hook-external-store
export function useNavigation(): NavigationSnapshot {
  return useSyncExternalStore(subscribeToNavigation, readNavigation, readNavigation);
}
