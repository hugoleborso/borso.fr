import { createListeners, whenHeard } from './listeners.utils';
import { selectRetryDelay } from './live-invalidation.core';
import type { StoredChanges } from './outbox.adapter';

export interface OpeningSettings {
  readonly read: () => Promise<StoredChanges>;
  readonly wait: (milliseconds: number) => Promise<void>;
  readonly onRead: () => void;
  readonly onUnreadable: (error: unknown) => void;
}

export interface OutboxOpening {
  readonly whenReadOnce: () => Promise<unknown>;
  readonly whenDecided: () => Promise<void>;
  readonly retry: () => void;
}

const FAILURES_BEFORE_SENDING_WITHOUT_THE_DISK = 3;

// @FollowsBlueprint external-store-module
export function createOutboxOpening(settings: OpeningSettings): OutboxOpening {
  const asked = createListeners<null>();
  let firstReading: Promise<StoredChanges> | null = null;
  let decision: Promise<void> | null = null;

  const readOnce = (): Promise<StoredChanges> => {
    firstReading ??= settings.read();
    return firstReading;
  };

  const open = async (): Promise<void> => {
    let reading = await readOnce();
    let failures = 1;
    const readAgain = async (): Promise<void> => {
      await Promise.race([settings.wait(selectRetryDelay(failures - 1)), whenHeard(asked)]);
      reading = await settings.read();
      failures += 1;
    };
    const insist = async (): Promise<void> => {
      while (reading.kind === 'not-read') await readAgain();
      settings.onRead();
    };
    while (reading.kind === 'not-read' && failures < FAILURES_BEFORE_SENDING_WITHOUT_THE_DISK) {
      await readAgain();
    }
    const latest = reading;
    const isStillUnread = latest.kind === 'not-read';
    if (isStillUnread) settings.onUnreadable(latest.error);
    void insist();
  };

  return {
    whenReadOnce: readOnce,
    whenDecided: () => {
      decision ??= open();
      return decision;
    },
    retry: () => asked.emit(null),
  };
}
