import { useMemo, useState, useSyncExternalStore } from 'react';
import { type ElementSize, keepKnownSize } from './element-size.core';
import { fitAtEachResize } from './text-room.adapter';

interface ElementSizeStore {
  readonly subscribe: (onStoreChange: () => void) => () => void;
  readonly readSize: () => ElementSize | null;
}

const leaveUnwatched = (): void => undefined;

function createElementSizeStore(element: HTMLElement | null): ElementSizeStore {
  let size: ElementSize | null = null;
  const measure = (): void => {
    if (element === null) return;
    size = keepKnownSize(size, { width: element.clientWidth, height: element.clientHeight });
  };
  measure();
  return {
    subscribe: (onStoreChange) => {
      if (element === null) return leaveUnwatched;
      const publish = (): void => {
        measure();
        onStoreChange();
      };
      return fitAtEachResize(publish, [element]) ?? leaveUnwatched;
    },
    readSize: () => size,
  };
}

const readNoSize = (): null => null;

// @FollowsBlueprint hook-external-store
export function useElementSize(): {
  readonly attach: (element: HTMLElement | null) => void;
  readonly size: ElementSize | null;
} {
  const [element, attach] = useState<HTMLElement | null>(null);
  const store = useMemo(() => createElementSizeStore(element), [element]);
  return { attach, size: useSyncExternalStore(store.subscribe, store.readSize, readNoSize) };
}
