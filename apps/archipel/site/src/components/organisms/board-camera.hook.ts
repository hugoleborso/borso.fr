import type { Bounds } from '@site/lib/board/board-layout.core';
import type { Point } from '@site/lib/board/board-geometry.core';
import { type PointerEvent, useRef, useState, type WheelEvent } from 'react';
import {
  applyGestureStep,
  type Camera,
  clampCamera,
  EMPTY_GESTURE,
  frameWholeBoard,
  type Gesture,
  movePointer,
  pressPointer,
  readVisibleBox,
  readWheelFactor,
  releasePointer,
  zoomAround,
} from './board-camera.core';
import { clientToBoard, type Viewport } from './board-viewport.core';

export interface BoardTap {
  readonly client: Point;
  readonly visible: Bounds;
  readonly viewport: Viewport;
}

export interface BoardCamera {
  readonly visible: Bounds;
  readonly gestureHandlers: {
    readonly onPointerDown: (event: PointerEvent<SVGSVGElement>) => void;
    readonly onPointerMove: (event: PointerEvent<SVGSVGElement>) => void;
    readonly onPointerUp: (event: PointerEvent<SVGSVGElement>) => void;
    readonly onPointerCancel: (event: PointerEvent<SVGSVGElement>) => void;
    readonly onWheel: (event: WheelEvent<SVGSVGElement>) => void;
  };
}

function readViewport(element: Element): Viewport {
  const box = element.getBoundingClientRect();
  return { left: box.left, top: box.top, width: box.width, height: box.height };
}

// @FollowsBlueprint hook-stateful-helper
export function useBoardCamera(bounds: Bounds, onTap: (tap: BoardTap) => void): BoardCamera {
  const [camera, setCamera] = useState<Camera>(() => frameWholeBoard(bounds));
  const gesture = useRef<Gesture>(EMPTY_GESTURE);
  const framed = clampCamera(camera, bounds);
  const visible = readVisibleBox(framed, bounds);

  function press(event: PointerEvent<SVGSVGElement>): void {
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = pressPointer(gesture.current, event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
  }

  function move(event: PointerEvent<SVGSVGElement>): void {
    const moved = movePointer(gesture.current, event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    gesture.current = moved.gesture;
    const viewport = readViewport(event.currentTarget);
    setCamera((current) =>
      applyGestureStep(clampCamera(current, bounds), bounds, viewport, moved.step),
    );
  }

  function release(event: PointerEvent<SVGSVGElement>): void {
    const released = releasePointer(gesture.current, event.pointerId);
    gesture.current = released.gesture;
    if (!released.isTap) return;
    onTap({
      client: { x: event.clientX, y: event.clientY },
      visible,
      viewport: readViewport(event.currentTarget),
    });
  }

  function cancel(event: PointerEvent<SVGSVGElement>): void {
    gesture.current = releasePointer(gesture.current, event.pointerId).gesture;
  }

  function zoomWithWheel(event: WheelEvent<SVGSVGElement>): void {
    const viewport = readViewport(event.currentTarget);
    const focus = clientToBoard({ x: event.clientX, y: event.clientY }, visible, viewport);
    setCamera(zoomAround(framed, bounds, focus, readWheelFactor(event.deltaY)));
  }

  return {
    visible,
    gestureHandlers: {
      onPointerDown: press,
      onPointerMove: move,
      onPointerUp: release,
      onPointerCancel: cancel,
      onWheel: zoomWithWheel,
    },
  };
}
