/** @DependsOnExternal browser-resize-observer */

import { useCallback, useSyncExternalStore } from 'react';
import type { ContentBox } from './cut-content.utils';

function isCutAtFullWidth(element: Element, isCut: (box: ContentBox) => boolean): boolean {
  if (!(element instanceof HTMLElement)) return isCut(element);
  element.style.setProperty('padding-right', '0');
  const isElementCut = isCut(element);
  element.style.removeProperty('padding-right');
  return isElementCut;
}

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
      const fonts = 'fonts' in document ? document.fonts : null;
      fonts?.addEventListener('loadingdone', onStoreChange);
      return () => {
        observer.disconnect();
        fonts?.removeEventListener('loadingdone', onStoreChange);
      };
    },
    [element],
  );
  const isElementCut = (): boolean => element !== null && isCutAtFullWidth(element, isCut);
  return useSyncExternalStore(subscribe, isElementCut);
}
