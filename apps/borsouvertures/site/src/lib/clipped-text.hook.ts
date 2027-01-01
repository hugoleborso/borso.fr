import { useSyncExternalStore } from 'react';
import { isHigherThanItsBox } from './clipped-text.utils';

function subscribeToResize(onChange: () => void): () => void {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
}

// @FollowsBlueprint hook-external-store
export function useIsTextClipped(text: HTMLElement | null): boolean {
  return useSyncExternalStore(subscribeToResize, () => text !== null && isHigherThanItsBox(text));
}
