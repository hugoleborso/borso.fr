import { useSyncExternalStore } from 'react';
import { type BandStatus, onBandStatusChange, readBandStatus } from './band.setup';

// @FollowsBlueprint hook-external-store
export function useBandStatus(): BandStatus {
  return useSyncExternalStore(onBandStatusChange, readBandStatus, readBandStatus);
}
