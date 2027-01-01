import { useCallback, useRef, useState } from 'react';
import { playNextPosition } from './slider-play.core';

export interface SliderPlay {
  readonly position: number;
  readonly lastPosition: number;
  readonly isPlaying: boolean;
  readonly moveTo: (position: number) => void;
  readonly togglePlay: () => void;
  readonly pause: () => void;
  readonly pauseOnceGone: (element: HTMLElement | null) => () => void;
}

// @FollowsBlueprint hook-timer-owned-by-handlers
export function useSliderPlay(positionCount: number, stepMilliseconds: number): SliderPlay {
  const [picked, setPicked] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const steps = useRef<ReturnType<typeof setInterval>>(undefined);

  const lastPosition = Math.max(0, positionCount - 1);
  const position = Math.min(picked ?? lastPosition, lastPosition);

  const pause = (): void => {
    clearInterval(steps.current);
    setIsPlaying(false);
  };
  const play = (): void => {
    let reached = position === lastPosition ? 0 : position;
    setPicked(reached);
    setIsPlaying(true);
    steps.current = setInterval(() => {
      const step = playNextPosition(reached, lastPosition);
      reached = step.position;
      setPicked(reached);
      if (step.isOver) pause();
    }, stepMilliseconds);
  };
  const pauseOnceGone = useCallback(
    () => (): void => {
      clearInterval(steps.current);
    },
    // Stryker disable next-line ArrayDeclaration: equivalent mutant, a constant in the list never changes either, so the callback stays the same one.
    [],
  );

  return {
    position,
    lastPosition,
    isPlaying,
    moveTo: (next) => {
      pause();
      setPicked(next);
    },
    togglePlay: isPlaying ? pause : play,
    pause,
    pauseOnceGone,
  };
}
