/** @DependsOnExternal browser-web-locks */

import type { LeaderElection } from '@tanstack/offline-transactions';
import { createListeners } from '../listeners.utils';

const LOCK_NAME = 'pragma-band-changes';

type HoldLock = (lock: Lock | null) => Promise<void>;

export interface TabLocks {
  readonly request: (name: string, options: LockOptions, hold: HoldLock) => Promise<unknown>;
}

export interface ChangeLeader extends LeaderElection {
  readonly whenReleased: () => Promise<void>;
}

// @FollowsBlueprint injected-browser-api
export function createChangeLeader(locks: TabLocks | undefined): ChangeLeader {
  const listeners = createListeners<boolean>();
  const release = new AbortController();
  let isLeading = false;
  let turn: Promise<unknown> = Promise.resolve();

  function holdUntilReleased(): Promise<void> {
    isLeading = true;
    return new Promise((resolve) => {
      if (release.signal.aborted) resolve();
      release.signal.addEventListener('abort', () => resolve());
    });
  }

  function askAtOnce(tabLocks: TabLocks): Promise<boolean> {
    return new Promise((resolve) => {
      const lead = async (lock: Lock | null): Promise<void> => {
        resolve(lock !== null);
        if (lock !== null) await holdUntilReleased();
      };
      turn = tabLocks.request(LOCK_NAME, { ifAvailable: true }, lead).catch(() => {
        isLeading = true;
        resolve(true);
      });
    });
  }

  async function takeOver(): Promise<void> {
    const held = holdUntilReleased();
    listeners.emit(true);
    await held;
  }

  function queue(tabLocks: TabLocks): void {
    turn = tabLocks.request(LOCK_NAME, { signal: release.signal }, takeOver).catch(() => undefined);
  }

  return {
    requestLeadership: async () => {
      if (locks === undefined) {
        isLeading = true;
        return true;
      }
      const isFree = await askAtOnce(locks);
      if (!isFree) queue(locks);
      return isFree;
    },
    releaseLeadership: () => {
      isLeading = false;
      release.abort();
    },
    isLeader: () => isLeading,
    onLeadershipChange: listeners.add,
    whenReleased: async () => {
      await turn;
    },
  };
}

export function readTabLocks(): TabLocks | undefined {
  return 'locks' in navigator ? navigator.locks : undefined;
}
