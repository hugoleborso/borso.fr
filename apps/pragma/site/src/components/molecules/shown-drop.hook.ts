import type { DragEndEvent } from '@dnd-kit/core';
import { useState } from 'react';
import { projectOrder } from './energy-curve.utils';
import { isSameOrder } from '@domain/setlist-order.core';
import { type Drop, selectShown } from './shown-drop.utils';

/**
 * @Blueprint hook-shown-until-the-source-answers
 * @BlueprintName Hook That Shows A Gesture Until Its Source Follows
 * @BlueprintUsage Use when a drop has to be on the screen in the same render as the gesture, while the cache it is written to notifies a frame later.
 * @BlueprintDescription Keeps the dropped state beside the state it was made from, shows it for as long as the given state is that one, and forgets it in the render where the given state changes. A refusal then shows by itself, with no effect to synchronise.
 */
export function useShownDrop<TShown>(
  given: TShown,
  isSame: (left: TShown, right: TShown) => boolean,
) {
  const [drop, setDrop] = useState<Drop<TShown> | null>(null);
  const shown = selectShown(drop, given, isSame);
  const isDropAnswered = drop !== null && shown === given;
  if (isDropAnswered) setDrop(null);
  return { shown, show: (next: TShown): void => setDrop({ from: given, shown: next }) };
}

export function useDroppedOrder(
  givenIds: readonly string[],
  onReorder: (orderedIds: readonly string[]) => void,
) {
  const { shown, show } = useShownDrop(givenIds, isSameOrder);
  const drop = ({ active, over }: DragEndEvent): void => {
    const ids = projectOrder(shown, String(active.id), over === null ? null : String(over.id));
    if (isSameOrder(ids, shown)) return;
    show(ids);
    onReorder(ids);
  };
  return { shownIds: [...shown], drop };
}
