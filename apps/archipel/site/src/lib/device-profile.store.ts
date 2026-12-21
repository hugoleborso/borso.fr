/** @DependsOnExternal browser-local-storage */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import {
  composeSeatTokenKey,
  type DeviceProfile,
  PROFILE_KEY,
  readProfile,
  readSeatToken,
  withProfileChange,
} from './device-profile.core';

// @FollowsBlueprint persisted-store-module
export function loadSeatToken(code: string): string | null {
  return readSeatToken(deviceStorage.getItem(composeSeatTokenKey(code)));
}

export function saveSeatToken(code: string, token: string): void {
  deviceStorage.setItem(composeSeatTokenKey(code), token);
}

export function loadProfile(): DeviceProfile {
  return readProfile(deviceStorage.getItem(PROFILE_KEY));
}

export function saveProfile(change: Partial<DeviceProfile>): void {
  deviceStorage.setItem(PROFILE_KEY, JSON.stringify(withProfileChange(loadProfile(), change)));
}
