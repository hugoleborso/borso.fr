import { useSyncExternalStore } from 'react';
import {
  type BandStatus,
  countWaitingBandChanges,
  onBandStatusChange,
  onWaitingCountChange,
  readBandLastSync,
  readBandStatus,
} from './band.setup';
import { onLastSyncNoted } from './last-sync.setup';

// @FollowsBlueprint hook-external-store
export function useBandStatus(): BandStatus {
  return useSyncExternalStore(onBandStatusChange, readBandStatus, readBandStatus);
}

// @FollowsBlueprint hook-external-store
export function useWaitingChangesCount(isOnline: boolean): number {
  const readCount = (): number => countWaitingBandChanges(isOnline);
  return useSyncExternalStore(onWaitingCountChange, readCount, readCount);
}

// @FollowsBlueprint hook-external-store
export function useBandLastSync(): number | null {
  return useSyncExternalStore(onLastSyncNoted, readBandLastSync, readBandLastSync);
}
