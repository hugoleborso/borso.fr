import type { DragEndEvent } from '@dnd-kit/core';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDroppedOrder } from './dropped-order.hook';

function buildDrop(liftedId: string, targetId: string | null): DragEndEvent {
  const rect = { current: { initial: null, translated: null } };
  const active = { id: liftedId, data: { current: undefined }, rect };
  const place = { width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 };
  return {
    active,
    over:
      targetId === null
        ? null
        : { id: targetId, rect: place, disabled: false, data: { current: undefined } },
    activatorEvent: new Event('pointerdown'),
    collisions: null,
    delta: { x: 0, y: 0 },
  };
}

function renderOrder() {
  const onReorder = vi.fn();
  const view = renderHook(({ ids }) => useDroppedOrder(ids, onReorder), {
    initialProps: { ids: ['a', 'b', 'c'] },
  });
  return { ...view, onReorder };
}

// @FollowsBlueprint test-query-hook
describe('useDroppedOrder', () => {
  it('shows a drop at once, then follows the given order, a refusal included', () => {
    const { result, rerender, onReorder } = renderOrder();

    act(() => result.current.drop(buildDrop('c', 'a')));
    expect(result.current.shownIds).toEqual(['c', 'a', 'b']);
    expect(onReorder).toHaveBeenCalledExactlyOnceWith(['c', 'a', 'b']);

    rerender({ ids: ['c', 'a', 'b'] });
    expect(result.current.shownIds).toEqual(['c', 'a', 'b']);
    rerender({ ids: ['a', 'b', 'c'] });
    expect(result.current.shownIds).toEqual(['a', 'b', 'c']);
  });

  it.each([
    ['on its own place', 'a'],
    ['outside the list', null],
  ])('asks for nothing when a row is dropped %s', (_name, targetId) => {
    const { result, onReorder } = renderOrder();

    act(() => result.current.drop(buildDrop('a', targetId)));

    expect(onReorder).not.toHaveBeenCalled();
  });
});
