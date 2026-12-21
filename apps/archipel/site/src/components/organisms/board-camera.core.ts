import type { Bounds } from '@site/lib/board/board-layout.core';
import type { Point } from '@site/lib/board/board-geometry.core';
import { clientToBoard, computeFit, type Viewport } from './board-viewport.core';

export interface Camera {
  readonly zoom: number;
  readonly centre: Point;
}

export interface Gesture {
  readonly pointers: ReadonlyMap<number, Point>;
  readonly travel: number;
  readonly isMultiTouch: boolean;
}

export const MAXIMUM_ZOOM = 3;
const MINIMUM_ZOOM = 1;
const HALF = 2;
const TAP_SLOP_PIXELS = 8;
const WHEEL_ZOOM_RATE = 0.002;

export const EMPTY_GESTURE: Gesture = { pointers: new Map(), travel: 0, isMultiTouch: false };

// @FollowsBlueprint utils-geometry
export function frameWholeBoard(bounds: Bounds): Camera {
  return {
    zoom: MINIMUM_ZOOM,
    centre: { x: bounds.left + bounds.width / HALF, y: bounds.top + bounds.height / HALF },
  };
}

function clampBetween(value: number, lowest: number, highest: number): number {
  return Math.min(Math.max(value, lowest), highest);
}

export function clampCamera(camera: Camera, bounds: Bounds): Camera {
  const zoom = clampBetween(camera.zoom, MINIMUM_ZOOM, MAXIMUM_ZOOM);
  const halfWidth = bounds.width / zoom / HALF;
  const halfHeight = bounds.height / zoom / HALF;
  return {
    zoom,
    centre: {
      x: clampBetween(
        camera.centre.x,
        bounds.left + halfWidth,
        bounds.left + bounds.width - halfWidth,
      ),
      y: clampBetween(
        camera.centre.y,
        bounds.top + halfHeight,
        bounds.top + bounds.height - halfHeight,
      ),
    },
  };
}

export function readVisibleBox(camera: Camera, bounds: Bounds): Bounds {
  const width = bounds.width / camera.zoom;
  const height = bounds.height / camera.zoom;
  return {
    left: camera.centre.x - width / HALF,
    top: camera.centre.y - height / HALF,
    width,
    height,
  };
}

export function zoomAround(camera: Camera, bounds: Bounds, focus: Point, factor: number): Camera {
  const zoom = clampBetween(camera.zoom * factor, MINIMUM_ZOOM, MAXIMUM_ZOOM);
  const kept = camera.zoom / zoom;
  return clampCamera(
    {
      zoom,
      centre: {
        x: focus.x + (camera.centre.x - focus.x) * kept,
        y: focus.y + (camera.centre.y - focus.y) * kept,
      },
    },
    bounds,
  );
}

export function panByPixels(
  camera: Camera,
  bounds: Bounds,
  viewport: Viewport,
  shift: Point,
): Camera {
  const { pixelsPerUnit } = computeFit(readVisibleBox(camera, bounds), viewport);
  return clampCamera(
    {
      zoom: camera.zoom,
      centre: {
        x: camera.centre.x - shift.x / pixelsPerUnit,
        y: camera.centre.y - shift.y / pixelsPerUnit,
      },
    },
    bounds,
  );
}

export function readWheelFactor(deltaY: number): number {
  return Math.exp(-deltaY * WHEEL_ZOOM_RATE);
}

export function pressPointer(gesture: Gesture, pointer: number, position: Point): Gesture {
  const pointers = new Map(gesture.pointers).set(pointer, position);
  return {
    pointers,
    travel: gesture.travel,
    isMultiTouch: gesture.isMultiTouch || pointers.size > 1,
  };
}

export type GestureStep =
  | { readonly kind: 'none' }
  | { readonly kind: 'pan'; readonly shift: Point }
  | { readonly kind: 'pinch'; readonly focus: Point; readonly factor: number };

function averageOf(points: readonly Point[]): Point {
  const total = points.reduce((sum, point) => ({ x: sum.x + point.x, y: sum.y + point.y }), {
    x: 0,
    y: 0,
  });
  return { x: total.x / points.length, y: total.y / points.length };
}

function measureSpread(points: readonly Point[]): number {
  const middle = averageOf(points);
  return Math.hypot(...points.flatMap((point) => [point.x - middle.x, point.y - middle.y]));
}

export function movePointer(
  gesture: Gesture,
  pointer: number,
  position: Point,
): { readonly gesture: Gesture; readonly step: GestureStep } {
  const previous = gesture.pointers.get(pointer);
  if (previous === undefined) return { gesture, step: { kind: 'none' } };
  const pointers = new Map(gesture.pointers).set(pointer, position);
  const moved = { x: position.x - previous.x, y: position.y - previous.y };
  const next = {
    pointers,
    travel: gesture.travel + Math.hypot(moved.x, moved.y),
    isMultiTouch: gesture.isMultiTouch,
  };
  if (pointers.size === 1) return { gesture: next, step: { kind: 'pan', shift: moved } };
  const before = [...gesture.pointers.values()];
  const after = [...pointers.values()];
  const spreadBefore = measureSpread(before);
  const factor = spreadBefore === 0 ? 1 : measureSpread(after) / spreadBefore;
  return { gesture: next, step: { kind: 'pinch', focus: averageOf(after), factor } };
}

export function releasePointer(
  gesture: Gesture,
  pointer: number,
): { readonly gesture: Gesture; readonly isTap: boolean } {
  const pointers = new Map(gesture.pointers);
  const wasPressed = pointers.delete(pointer);
  const isTap = wasPressed && !gesture.isMultiTouch && gesture.travel <= TAP_SLOP_PIXELS;
  const isOver = pointers.size === 0;
  return {
    gesture: isOver ? EMPTY_GESTURE : { ...gesture, pointers },
    isTap,
  };
}

export function applyGestureStep(
  camera: Camera,
  bounds: Bounds,
  viewport: Viewport,
  step: GestureStep,
): Camera {
  switch (step.kind) {
    case 'none':
      return camera;
    case 'pan':
      return panByPixels(camera, bounds, viewport, step.shift);
    case 'pinch':
      return zoomAround(
        camera,
        bounds,
        clientToBoard(step.focus, readVisibleBox(camera, bounds), viewport),
        step.factor,
      );
  }
}
