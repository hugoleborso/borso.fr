import type { LiveMessage } from '@domain/views/live-message.types';
import { useSyncExternalStore } from 'react';
import { REACTION_SHOWN_MILLISECONDS, type ReceivedReaction } from './live-game.core';

const listeners = new Set<() => void>();
let shown: ReceivedReaction | null = null;
let nextId = 0;

function notify(): void {
  listeners.forEach((listener) => listener());
}

export function announceReaction(message: Extract<LiveMessage, { kind: 'reaction' }>): void {
  nextId += 1;
  const reaction: ReceivedReaction = { id: nextId, from: message.from, reaction: message.reaction };
  shown = reaction;
  notify();
  setTimeout(() => {
    if (shown?.id !== reaction.id) return;
    shown = null;
    notify();
  }, REACTION_SHOWN_MILLISECONDS);
}

function subscribeToReactions(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

function readShownReaction(): ReceivedReaction | null {
  return shown;
}

// @FollowsBlueprint hook-external-store
export function useShownReaction(): ReceivedReaction | null {
  return useSyncExternalStore(subscribeToReactions, readShownReaction, readShownReaction);
}
