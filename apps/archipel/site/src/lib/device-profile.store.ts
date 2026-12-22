/** @DependsOnExternal browser-local-storage */
/** @DependsOnExternal browser-navigator-languages */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import {
  composeSeatTokenKey,
  type DeviceProfile,
  type Language,
  pickLanguage,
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
  saveProfile({ lastGameCode: code });
}

export function forgetSeat(code: string): void {
  deviceStorage.removeItem(composeSeatTokenKey(code));
  saveProfile({ lastGameCode: null });
}

export function loadProfile(): DeviceProfile {
  return readProfile(deviceStorage.getItem(PROFILE_KEY));
}

export function saveProfile(change: Partial<DeviceProfile>): void {
  deviceStorage.setItem(PROFILE_KEY, JSON.stringify(withProfileChange(loadProfile(), change)));
}

export function loadLanguage(): Language {
  const deviceTags = typeof navigator === 'undefined' ? [] : navigator.languages;
  return pickLanguage(loadProfile().language, deviceTags);
}
