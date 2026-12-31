const SCREEN_PERCENT = 100;
const KEPT_OFF_THE_EDGES = 0.8;
const PRESS_MILLISECONDS = 100;
const DRAG_MILLISECONDS = 300;
const PINCH_MILLISECONDS = 600;
const STILL_BEFORE_LIFT_MILLISECONDS = 200;
const PINCHING_FINGERS = [
  { id: 'left-finger', side: -1 },
  { id: 'right-finger', side: 1 },
] as const;
export const HELD_DRAG_MILLISECONDS = 3000;

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export interface ScreenSize {
  readonly width: number;
  readonly height: number;
}

type FingerAction =
  | {
      readonly type: 'pointerMove';
      readonly duration: number;
      readonly x: number;
      readonly y: number;
    }
  | { readonly type: 'pointerDown' | 'pointerUp'; readonly button: 0 }
  | { readonly type: 'pause'; readonly duration: number };

export interface Finger {
  readonly type: 'pointer';
  readonly id: string;
  readonly parameters: { readonly pointerType: 'touch' };
  readonly actions: readonly FingerAction[];
}

interface FingerPath {
  readonly from: ScreenPoint;
  readonly to: ScreenPoint;
  readonly moveMilliseconds: number;
  readonly stillMilliseconds: number;
}

function createFinger(id: string, path: FingerPath): Finger {
  return {
    type: 'pointer',
    id,
    parameters: { pointerType: 'touch' },
    actions: [
      { type: 'pointerMove', duration: 0, ...path.from },
      { type: 'pointerDown', button: 0 },
      { type: 'pause', duration: PRESS_MILLISECONDS },
      { type: 'pointerMove', duration: path.moveMilliseconds, ...path.to },
      { type: 'pause', duration: path.stillMilliseconds },
      { type: 'pointerUp', button: 0 },
    ],
  };
}

function placeOn(screen: ScreenSize, percent: ScreenPoint): ScreenPoint {
  return {
    x: Math.round((screen.width * percent.x) / SCREEN_PERCENT),
    y: Math.round((screen.height * percent.y) / SCREEN_PERCENT),
  };
}

export function buildDrag(
  screen: ScreenSize,
  drag: { readonly from: ScreenPoint; readonly to: ScreenPoint; readonly isHeld: boolean },
): readonly Finger[] {
  return [
    createFinger('finger', {
      from: placeOn(screen, drag.from),
      to: placeOn(screen, drag.to),
      moveMilliseconds: DRAG_MILLISECONDS,
      stillMilliseconds: drag.isHeld ? HELD_DRAG_MILLISECONDS : 0,
    }),
  ];
}

export function buildPinch(
  screen: ScreenSize,
  pinch: { readonly scale: number; readonly center: ScreenPoint },
): readonly Finger[] {
  const center = placeOn(screen, pinch.center);
  const widest = Math.min(center.x, screen.width - center.x) * KEPT_OFF_THE_EDGES;
  const first = widest / Math.max(pinch.scale, 1);
  const last = first * pinch.scale;
  return PINCHING_FINGERS.map(({ id, side }) =>
    createFinger(id, {
      from: { x: Math.round(center.x + side * first), y: center.y },
      to: { x: Math.round(center.x + side * last), y: center.y },
      moveMilliseconds: PINCH_MILLISECONDS,
      stillMilliseconds: STILL_BEFORE_LIFT_MILLISECONDS,
    }),
  );
}
