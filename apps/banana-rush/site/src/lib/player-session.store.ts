/** @DependsOnExternal browser-local-storage */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { readSeats, type Seat, selectSeat, withSeat } from './player-session.core';

const STORAGE_KEY = 'banana-rush.seats';

// @FollowsBlueprint persisted-store-module
export function loadSeat(joinCode: string): Seat | null {
  return selectSeat(readSeats(deviceStorage.getItem(STORAGE_KEY)), joinCode);
}

export function saveSeat(joinCode: string, seat: Seat): void {
  deviceStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(withSeat(readSeats(deviceStorage.getItem(STORAGE_KEY)), joinCode, seat)),
  );
}
