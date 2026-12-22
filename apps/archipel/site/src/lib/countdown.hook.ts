import { useSyncExternalStore } from 'react';
import { formatClock, secondsSince, secondsUntil } from './countdown.core';
import { readMomentHeldThroughRenders, subscribeToTicks, TICK_MILLISECONDS } from './tick.store';

function useLastTick(): number {
  return useSyncExternalStore(
    subscribeToTicks,
    readMomentHeldThroughRenders,
    readMomentHeldThroughRenders,
  );
}

// @FollowsBlueprint hook-clock-through-an-external-store
export function useCountdown(deadline: string | null): string | null {
  const nextTick = useLastTick() + TICK_MILLISECONDS;
  return formatClock(secondsUntil(deadline, nextTick));
}

export function useElapsed(since: string | null): string | null {
  return formatClock(secondsSince(since, useLastTick()));
}
