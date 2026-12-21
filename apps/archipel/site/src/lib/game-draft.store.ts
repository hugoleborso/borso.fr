import { useSyncExternalStore } from 'react';
import { DEFAULT_DRAFT, type GameDraft } from './game-draft.core';

const listeners = new Set<() => void>();
let draft: GameDraft = DEFAULT_DRAFT;

function subscribeToDraft(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

function readDraft(): GameDraft {
  return draft;
}

export function updateDraft(change: (current: GameDraft) => GameDraft): void {
  draft = change(draft);
  listeners.forEach((listener) => listener());
}

export function resetDraft(): void {
  updateDraft(() => DEFAULT_DRAFT);
}

// @FollowsBlueprint hook-external-store
export function useGameDraft(): GameDraft {
  return useSyncExternalStore(subscribeToDraft, readDraft, readDraft);
}
