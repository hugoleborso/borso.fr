/** @DependsOnExternal browser-local-storage */

import { type PirateAvatar, pirateAvatarSchema } from '@domain/pirate-avatar.core';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { readRegulars, type Regular, rememberRegulars, type RosterPlayer } from './roster.core';
import { parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';

const STORAGE_KEY = 'skull-king.regulars';
const LAST_PIRATE_KEY = 'skull-king.last-pirate';
const EXPANSION_KEY = 'skull-king.expansion';

// @FollowsBlueprint persisted-store-module
export function loadRegulars(): readonly Regular[] {
  return readRegulars(deviceStorage.getItem(STORAGE_KEY));
}

export function saveRegulars(table: readonly RosterPlayer[]): void {
  deviceStorage.setItem(STORAGE_KEY, JSON.stringify(rememberRegulars(loadRegulars(), table)));
}

export function loadLastPirate(): PirateAvatar | null {
  return parseStoredRecord(deviceStorage.getItem(LAST_PIRATE_KEY), pirateAvatarSchema);
}

export function saveLastPirate(avatar: PirateAvatar): void {
  deviceStorage.setItem(LAST_PIRATE_KEY, JSON.stringify(avatar));
}

export function hasRememberedExpansion(): boolean {
  return deviceStorage.getItem(EXPANSION_KEY) === 'true';
}

export function saveHasExpansion(hasExpansion: boolean): void {
  deviceStorage.setItem(EXPANSION_KEY, String(hasExpansion));
}
