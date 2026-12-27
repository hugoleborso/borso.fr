/** @DependsOnExternal browser-resize-observer */

import { useCallback, useSyncExternalStore } from 'react';
import type { ContentBox } from './cut-content.utils';

const MEASURED_ATTRIBUTE = 'data-measured';

function isCutAtFullWidth(element: HTMLElement, isCut: (box: ContentBox) => boolean): boolean {
  element.style.setProperty('padding-right', '0');
  element.toggleAttribute(MEASURED_ATTRIBUTE, true);
  const isElementCut = isCut(element);
  element.toggleAttribute(MEASURED_ATTRIBUTE, false);
  element.style.removeProperty('padding-right');
  return isElementCut;
}

// @FollowsBlueprint hook-external-store
export function useIsContentCut(
  element: HTMLElement | null,
  isCut: (box: ContentBox) => boolean,
): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (element === null) return () => undefined;
      const observer = new ResizeObserver(onStoreChange);
      for (const sized of [element, ...element.children]) observer.observe(sized);
      const { fonts } = document;
      fonts.addEventListener('loadingdone', onStoreChange);
      return () => {
        observer.disconnect();
        fonts.removeEventListener('loadingdone', onStoreChange);
      };
    },
    [element],
  );
  const isElementCut = (): boolean => element !== null && isCutAtFullWidth(element, isCut);
  return useSyncExternalStore(subscribe, isElementCut);
}
