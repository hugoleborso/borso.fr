import type { DragEndEvent } from '@dnd-kit/core';
import { useState } from 'react';
import {
  type DroppedOrder,
  isSameOrder,
  projectOrder,
  selectShownOrder,
} from './energy-curve.utils';

/**
 * @Blueprint hook-shown-until-the-source-answers
 * @BlueprintName Hook That Shows A Gesture Until Its Source Follows
 * @BlueprintUsage Use when a drop has to be on the screen in the same render as the gesture, while the cache it is written to notifies a frame later.
 * @BlueprintDescription Keeps the dropped order beside the order it was made from, shows it for as long as the given order is that one, and forgets it in the render where the given order changes. A refusal then shows by itself, with no effect to synchronise.
 */
export function useDroppedOrder(
  givenIds: readonly string[],
  onReorder: (orderedIds: readonly string[]) => void,
) {
  const [dropped, setDropped] = useState<DroppedOrder | null>(null);
  const shownIds = selectShownOrder(dropped, givenIds);
  const isDropAnswered = dropped !== null && shownIds === givenIds;
  if (isDropAnswered) setDropped(null);

  const drop = ({ active, over }: DragEndEvent): void => {
    const targetId = over === null ? null : String(over.id);
    const ids = projectOrder(shownIds, String(active.id), targetId);
    if (isSameOrder(ids, shownIds)) return;
    setDropped({ from: givenIds, ids });
    onReorder(ids);
  };

  return { shownIds: [...shownIds], drop };
}
