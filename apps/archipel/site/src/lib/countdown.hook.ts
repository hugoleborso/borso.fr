import { useSyncExternalStore } from 'react';
import { formatClock, secondsSince, secondsUntil } from './countdown.core';
import { readTickHeldThroughRenders, subscribeToTicks, TICK_MILLISECONDS } from './tick.store';

function useNow(): number {
  const tick = useSyncExternalStore(
    subscribeToTicks,
    readTickHeldThroughRenders,
    readTickHeldThroughRenders,
  );
  return tick * TICK_MILLISECONDS;
}

// @FollowsBlueprint hook-clock-through-an-external-store
export function useCountdown(deadline: string | null): string | null {
  return formatClock(secondsUntil(deadline, useNow()));
}

export function useElapsed(since: string | null): string | null {
  return formatClock(secondsSince(since, useNow()));
}
