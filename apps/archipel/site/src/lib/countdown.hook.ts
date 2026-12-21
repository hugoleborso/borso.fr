import { useSyncExternalStore } from 'react';
import { formatClock, secondsSince, secondsUntil } from './countdown.core';

const TICK_MILLISECONDS = 500;

function subscribeToTicks(onTick: () => void): () => void {
  const interval = setInterval(onTick, TICK_MILLISECONDS);
  return () => {
    clearInterval(interval);
  };
}

function readCoarseTick(): number {
  return Math.floor(Date.now() / TICK_MILLISECONDS);
}

// @FollowsBlueprint hook-clock-through-an-external-store
export function useCountdown(deadline: string | null): string | null {
  const tick = useSyncExternalStore(subscribeToTicks, readCoarseTick, readCoarseTick);
  return formatClock(secondsUntil(deadline, tick * TICK_MILLISECONDS));
}

export function useElapsed(since: string | null): string | null {
  const tick = useSyncExternalStore(subscribeToTicks, readCoarseTick, readCoarseTick);
  return formatClock(secondsSince(since, tick * TICK_MILLISECONDS));
}
