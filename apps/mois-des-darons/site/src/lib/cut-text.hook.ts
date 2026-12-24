/** @DependsOnExternal browser-resize-observer */

import { useCallback, useSyncExternalStore } from 'react';
import { isTextTallerThanBox } from './cut-text.utils';

// @FollowsBlueprint hook-external-store
export function useIsTextCut(text: Element | null): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const canObserve = text !== null && typeof window.ResizeObserver === 'function';
      if (!canObserve) return () => undefined;
      const observer = new ResizeObserver(onStoreChange);
      observer.observe(text);
      document.fonts.addEventListener('loadingdone', onStoreChange);
      return () => {
        observer.disconnect();
        document.fonts.removeEventListener('loadingdone', onStoreChange);
      };
    },
    [text],
  );
  return useSyncExternalStore(subscribe, () => text !== null && isTextTallerThanBox(text));
}
