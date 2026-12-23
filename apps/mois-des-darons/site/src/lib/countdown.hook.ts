import { useSyncExternalStore } from 'react';
import { computeServerNow } from './countdown.core';
import { useMe } from './queries/account.queries';

const TICK_MILLISECONDS = 10_000;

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
export function useCompetitionNow(serverNow: string): Date {
  const tick = useSyncExternalStore(subscribeToTicks, readCoarseTick, readCoarseTick);
  const { dataUpdatedAt } = useMe();
  return computeServerNow(
    serverNow,
    dataUpdatedAt,
    Math.max(tick * TICK_MILLISECONDS, dataUpdatedAt),
  );
}
