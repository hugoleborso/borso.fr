import { useState } from 'react';
import { watchLayout } from '../../lib/clipped-text.adapter';
import { selectDroppedCount } from './draft-board.core';

interface MessageRoom {
  readonly droppedCount: number;
  readonly trackFrame: (element: HTMLElement | null) => (() => void) | undefined;
  readonly measureMessage: (element: HTMLElement | null) => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useMessageRoom(): MessageRoom {
  const [{ droppedCount }, setRoom] = useState({ droppedCount: 0 });
  const [trackFrame] = useState(
    () => (element: HTMLElement | null) =>
      element?.parentElement
        ? watchLayout([element.parentElement], () => setRoom({ droppedCount: 0 }))
        : undefined,
  );
  return {
    droppedCount,
    trackFrame,
    measureMessage: (element) => {
      const text = element?.querySelector('[data-cut-text]');
      if (!element || !text) return;
      const next = selectDroppedCount(droppedCount, element.offsetHeight, text.scrollHeight);
      if (next === droppedCount) return;
      setRoom({ droppedCount: next });
    },
  };
}
