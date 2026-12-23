/** @DependsOnExternal browser-resize-observer */

import { useMemo, useSyncExternalStore } from 'react';

interface ElementWidthStore {
  readonly subscribe: (onStoreChange: () => void) => () => void;
  readonly readWidth: () => number | null;
}

function measure(element: Element | null): number | null {
  return element === null ? null : element.getBoundingClientRect().width;
}

function createElementWidthStore(element: Element | null): ElementWidthStore {
  let width = measure(element);

  return {
    subscribe: (onStoreChange) => {
      if (element === null) return () => undefined;
      const observer = new ResizeObserver(() => {
        width = measure(element);
        onStoreChange();
      });
      observer.observe(element);
      return () => observer.disconnect();
    },
    readWidth: () => width,
  };
}

function widthOnServer(): number | null {
  return null;
}

// @FollowsBlueprint hook-external-store
export function useElementWidth(element: Element | null): number | null {
  const store = useMemo(() => createElementWidthStore(element), [element]);
  return useSyncExternalStore(store.subscribe, store.readWidth, widthOnServer);
}
