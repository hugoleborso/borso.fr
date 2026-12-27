import { type MouseEvent, type PointerEvent, useRef, useState } from 'react';
import { pulseHaptic } from './haptic.adapter';
import {
  hasMovedBeyondTolerance,
  LONG_PRESS_DELAY_MS,
  type PointerPoint,
  type SwipeDirection,
  selectCommittedSwipe,
  selectSwipeOffset,
} from './press-gesture.core';
import { swallowTrailingClick } from './trailing-click.adapter';

export interface PressGestureOptions {
  readonly onLongPress?: () => void;
  readonly onSwipeRight?: () => void;
  readonly onSwipeLeft?: () => void;
}

export interface PressGestureHandlers {
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerUp: () => void;
  readonly onPointerCancel: () => void;
  readonly onContextMenu: (event: MouseEvent<HTMLElement>) => void;
}

export interface PressGesture {
  readonly handlers: PressGestureHandlers;
  readonly swipeOffset: number;
}

const PRIMARY_BUTTON = 0;

function readPoint(event: PointerEvent<HTMLElement>): PointerPoint {
  return { x: event.clientX, y: event.clientY };
}

function fire(gesture: () => void): void {
  swallowTrailingClick();
  pulseHaptic();
  gesture();
}

export function usePressGesture({
  onLongPress,
  onSwipeRight,
  onSwipeLeft,
}: PressGestureOptions): PressGesture {
  const swipeDirections = { right: onSwipeRight !== undefined, left: onSwipeLeft !== undefined };
  const isSwipeOffered = swipeDirections.right || swipeDirections.left;
  const swipeHandlers = new Map<SwipeDirection | null, (() => void) | undefined>([
    ['right', onSwipeRight],
    ['left', onSwipeLeft],
  ]);
  const startRef = useRef<PointerPoint | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hasMovedRef = useRef(false);
  const [swipeOffset, setSwipeOffset] = useState(0);

  const cancelTimer = (): void => {
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
  };
  const reset = (): void => {
    cancelTimer();
    startRef.current = null;
    setSwipeOffset(0);
  };

  return {
    swipeOffset,
    handlers: {
      onPointerDown: (event) => {
        if (event.button !== PRIMARY_BUTTON) return;
        hasMovedRef.current = false;
        startRef.current = readPoint(event);
        if (onLongPress === undefined) return;
        const pressed = event.currentTarget;
        timerRef.current = setTimeout(() => {
          if (!pressed.isConnected) return;
          reset();
          fire(onLongPress);
        }, LONG_PRESS_DELAY_MS);
      },
      onPointerMove: (event) => {
        const start = startRef.current;
        if (start === null) return;
        const current = readPoint(event);
        const hasMoved = hasMovedBeyondTolerance(start, current);
        if (hasMoved) {
          hasMovedRef.current = true;
          cancelTimer();
        }
        if (isSwipeOffered) setSwipeOffset(selectSwipeOffset(start, current, swipeDirections));
      },
      onPointerUp: () => {
        const swipe = swipeHandlers.get(selectCommittedSwipe(swipeOffset));
        if (swipe !== undefined) fire(swipe);
        else if (hasMovedRef.current) swallowTrailingClick();
        reset();
      },
      onPointerCancel: reset,
      onContextMenu: (event) => {
        if (onLongPress !== undefined) event.preventDefault();
      },
    },
  };
}

export const PRESSABLE_CLASS_NAME = 'select-none [-webkit-touch-callout:none]';
