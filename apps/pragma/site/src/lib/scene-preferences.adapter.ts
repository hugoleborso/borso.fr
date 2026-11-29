/**
 * @Feature songs
 * @DependsOnExternal browser-local-storage
 */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';

const SCENE_KEY_PREFIX = 'pragma.scene.';
export const SCENE_FONT_SIZE_KEY = `${SCENE_KEY_PREFIX}font-size`;
export const SCENE_SCROLL_SPEED_KEY = `${SCENE_KEY_PREFIX}scroll-speed`;

// @FollowsBlueprint adapter-storage-keyed-by-record
export function sceneTransposeKeyOfSong(songId: string): string {
  return `${SCENE_KEY_PREFIX}transpose.${songId}`;
}

export function readSceneSetting(key: string): string | null {
  return deviceStorage.getItem(key);
}

export function writeSceneSetting(key: string, value: string): void {
  deviceStorage.setItem(key, value);
}
