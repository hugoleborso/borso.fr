import { createListeners } from './listeners.utils';

let isNewVersionOut = false;
const newVersions = createListeners<boolean>();

export function noteNewVersion(): void {
  isNewVersionOut = true;
  newVersions.emit(isNewVersionOut);
}

export function wasNewVersionNoted(): boolean {
  return isNewVersionOut;
}

// @FollowsBlueprint external-store-module
export function subscribeNewVersion(listener: () => void): () => void {
  return newVersions.add(listener);
}
