/** @DependsOnExternal browser-resize-observer */

import { useCallback, useSyncExternalStore } from 'react';
import type { ContentBox } from './cut-content.utils';

// @FollowsBlueprint hook-external-store
export function useIsContentCut(
  element: Element | null,
  isCut: (box: ContentBox) => boolean,
): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (element === null) return () => undefined;
      const observer = new ResizeObserver(onStoreChange);
      for (const sized of [element, ...element.children]) observer.observe(sized);
      return () => observer.disconnect();
    },
    [element],
  );
  const isElementCut = (): boolean => element !== null && isCut(element);
  return useSyncExternalStore(subscribe, isElementCut);
}
