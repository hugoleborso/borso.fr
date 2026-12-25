import { type MouseEvent, type PointerEvent, useRef } from 'react';
import { type DragPress, followDrag } from './sideways-drag.core';

// @FollowsBlueprint hook-stateful-helper
export function useSidewaysDrag(onDrag: (movedBy: number) => void) {
  const pressed = useRef<DragPress | null>(null);
  const hasDragged = useRef(false);

  const release = () => {
    pressed.current = null;
  };

  return {
    onPointerDown: ({ clientX, clientY }: PointerEvent<HTMLElement>) => {
      hasDragged.current = false;
      pressed.current = { spot: { clientX, clientY }, isDragging: false };
    },
    onPointerMove: ({ clientX, clientY, pointerId, currentTarget }: PointerEvent<HTMLElement>) => {
      if (pressed.current === null) return;
      const { press, movedBy } = followDrag(pressed.current, { clientX, clientY });
      pressed.current = press;
      if (movedBy === 0) return;
      hasDragged.current = true;
      currentTarget.setPointerCapture(pointerId);
      onDrag(movedBy);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (!hasDragged.current) return;
      hasDragged.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
