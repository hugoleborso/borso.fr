import type { Bounds } from '@site/lib/board/board-layout.core';
import type { Point } from '@site/lib/board/board-geometry.core';
import { replaceEqualDeep } from '@tanstack/react-query';
import {
  type Dispatch,
  type PointerEvent,
  type RefCallback,
  type SetStateAction,
  useRef,
  useState,
  type WheelEvent,
} from 'react';
import {
  applyGestureStep,
  type Camera,
  EMPTY_GESTURE,
  type Gesture,
  movePointer,
  pressPointer,
  readVisibleBox,
  readWheelFactor,
  releasePointer,
  settleCamera,
  zoomAround,
} from './board-camera.core';
import { clientToBoard, type Viewport } from './board-viewport.core';

export interface BoardTap {
  readonly client: Point;
  readonly visible: Bounds;
  readonly viewport: Viewport;
}

export interface MeasuredViewport {
  readonly frame: SVGSVGElement | null;
  readonly viewport: Viewport | null;
  readonly measureRef: RefCallback<SVGSVGElement>;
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

export function readViewport(element: Element): Viewport {
  const box = element.getBoundingClientRect();
  return { left: box.left, top: box.top, width: box.width, height: box.height };
}

function measuredIntoOnceWithNoDependencyList(
  setMeasured: Dispatch<SetStateAction<Viewport | null>>,
  setFrame: Dispatch<SetStateAction<SVGSVGElement | null>>,
): RefCallback<SVGSVGElement> {
  return (element) => {
    if (element === null) return;
    setFrame(element);
    const measure = () => {
      const shown = readViewport(element);
      setMeasured((current) => replaceEqualDeep(current, shown));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  };
}

// @FollowsBlueprint hook-stateful-helper
export function useMeasuredViewport(): MeasuredViewport {
  const [viewport, setViewport] = useState<Viewport | null>(null);
  const [frame, setFrame] = useState<SVGSVGElement | null>(null);
  const [measureRef] = useState(() => measuredIntoOnceWithNoDependencyList(setViewport, setFrame));
  return { frame, viewport, measureRef };
}

export function useBoardCamera(
  bounds: Bounds,
  measured: Viewport | null,
  onTap: (tap: BoardTap) => void,
): BoardCamera {
  const [camera, setCamera] = useState<Camera | null>(null);
  const gesture = useRef<Gesture>(EMPTY_GESTURE);
  const framed = settleCamera(camera, bounds, measured);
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
      applyGestureStep(settleCamera(current, bounds, viewport), bounds, viewport, moved.step),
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
    setCamera(
      zoomAround(framed, bounds, viewport, {
        focus: clientToBoard({ x: event.clientX, y: event.clientY }, visible, viewport),
        factor: readWheelFactor(event.deltaY),
      }),
    );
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
