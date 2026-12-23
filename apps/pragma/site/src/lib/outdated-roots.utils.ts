import { createListeners } from './listeners.utils';

export interface OutdatedRoots {
  readonly add: (root: string) => void;
  readonly announce: (root: string) => void;
  readonly onAnnounced: (listener: (root: string) => void) => () => void;
}

// @FollowsBlueprint utils-pure-module
export function createOutdatedRoots(): OutdatedRoots {
  const outdated = new Set<string>();
  const announced = createListeners<string>();
  return {
    add: (root) => {
      outdated.add(root);
    },
    announce: (root) => {
      if (outdated.delete(root)) announced.emit(root);
    },
    onAnnounced: announced.add,
  };
}
