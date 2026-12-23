import { createListeners, type Listeners } from './listeners.utils';
import type { OutboxStorage, StoredChanges } from './outbox.adapter';
import type { DepartureLog } from './outbox-departures.adapter';
import {
  EMPTY_OUTBOX,
  type KeptChange,
  mergeChanges,
  type OutboxSnapshot,
  summariseOutbox,
} from './outbox.core';

export interface QueueSettings {
  readonly storage: OutboxStorage;
  readonly departures: DepartureLog;
  readonly readMemberId: () => string | null;
  readonly isOnline: () => boolean;
  readonly now: () => number;
}

export interface OwnChange {
  readonly change: KeptChange;
  readonly resolve: (response: Response) => void;
  readonly wasDelayed: boolean;
}

export interface OutboxQueue {
  readonly changed: Listeners<null>;
  readonly ownChanges: Map<string, OwnChange>;
  readonly changes: () => readonly KeptChange[];
  readonly snapshot: () => OutboxSnapshot;
  readonly publish: (next?: readonly KeptChange[]) => void;
  readonly read: () => Promise<StoredChanges>;
  readonly forget: (key: string) => Promise<void>;
  readonly rewrite: (change: KeptChange) => Promise<void>;
  readonly keepRefused: (change: KeptChange, canSendAgain: boolean) => Promise<void>;
  readonly dismiss: (key: string) => Promise<void>;
  readonly keepWaitingAgain: (key: string) => Promise<void>;
}

// @FollowsBlueprint external-store-module
export function createOutboxQueue(settings: QueueSettings): OutboxQueue {
  const changed = createListeners<null>();
  const ownChanges = new Map<string, OwnChange>();
  const unsavedRewrites = new Map<string, KeptChange>();
  const answeredKeys = new Set<string>();
  let changes: readonly KeptChange[] = [];
  let snapshot = EMPTY_OUTBOX;

  const publish = (next: readonly KeptChange[] = changes): void => {
    changes = next;
    snapshot = summariseOutbox({
      changes,
      memberId: settings.readMemberId(),
      isOnline: settings.isOnline(),
      now: settings.now(),
    });
    changed.emit(null);
  };

  const rewrite = async (change: KeptChange): Promise<void> => {
    const own = ownChanges.get(change.key);
    if (own !== undefined) ownChanges.set(change.key, { ...own, change });
    unsavedRewrites.set(change.key, change);
    publish(changes.map((current) => (current.key === change.key ? change : current)));
    const outcome = await settings.storage.save(change);
    const isSaved = outcome.kind === 'kept' && unsavedRewrites.get(change.key) === change;
    if (isSaved) unsavedRewrites.delete(change.key);
  };

  const read = async (): Promise<StoredChanges> => {
    const reading = await settings.storage.list();
    const stored = reading.kind === 'read' ? reading.changes : changes;
    const own = new Map([
      ...[...ownChanges.values()].map((entry) => [entry.change.key, entry.change] as const),
      ...unsavedRewrites,
    ]);
    publish(mergeChanges(stored, [...own.values()]).filter(({ key }) => !answeredKeys.has(key)));
    return reading;
  };

  const forget = async (key: string): Promise<void> => {
    answeredKeys.add(key);
    unsavedRewrites.delete(key);
    publish(changes.filter((change) => change.key !== key));
    await settings.storage.remove(key);
  };

  return {
    changed,
    ownChanges,
    changes: () => changes,
    snapshot: () => snapshot,
    publish,
    read,
    forget,
    rewrite,
    keepRefused: async (change, canSendAgain) =>
      await rewrite({ ...change, state: 'refused', canSendAgain }),
    dismiss: async (key) => {
      await read();
      const isRefused = changes.some((change) => change.key === key && change.state === 'refused');
      if (isRefused) await forget(key);
    },
    keepWaitingAgain: async (key) => {
      await read();
      const refused = changes.find((change) => change.key === key && change.canSendAgain);
      if (refused === undefined) return;
      settings.departures.forgetNewerThan(refused);
      await rewrite({ ...refused, state: 'waiting', canSendAgain: false, serverErrors: null });
    },
  };
}
