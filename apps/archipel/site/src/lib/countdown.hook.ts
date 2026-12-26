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
export function useSecondsLeft(deadline: string | null): number | null {
  return secondsUntil(deadline, useLastTick() + TICK_MILLISECONDS);
}

export function useElapsed(since: string | null): string | null {
  return formatClock(secondsSince(since, useLastTick()));
}
