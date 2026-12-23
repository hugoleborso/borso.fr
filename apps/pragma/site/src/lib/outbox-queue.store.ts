import { createListeners, type Listeners } from './listeners.utils';
import type { OutboxStorage, StoredChanges } from './outbox.adapter';
import {
  EMPTY_OUTBOX,
  type KeptChange,
  mergeChanges,
  type OutboxSnapshot,
  summariseOutbox,
} from './outbox.core';

export interface QueueSettings {
  readonly storage: OutboxStorage;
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
  readonly keepWaitingAgain: (key: string) => Promise<void>;
}

// @FollowsBlueprint external-store-module
export function createOutboxQueue(settings: QueueSettings): OutboxQueue {
  const changed = createListeners<null>();
  const ownChanges = new Map<string, OwnChange>();
  const refusedChanges = new Map<string, KeptChange>();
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
    publish(changes.map((current) => (current.key === change.key ? change : current)));
    await settings.storage.save(change);
  };

  return {
    changed,
    ownChanges,
    changes: () => changes,
    snapshot: () => snapshot,
    publish,
    read: async () => {
      const reading = await settings.storage.list();
      const stored = reading.kind === 'read' ? reading.changes : changes;
      const own = [
        ...refusedChanges.values(),
        ...[...ownChanges.values()].map((entry) => entry.change),
      ];
      publish(mergeChanges(stored, own).filter((change) => !answeredKeys.has(change.key)));
      return reading;
    },
    forget: async (key) => {
      answeredKeys.add(key);
      refusedChanges.delete(key);
      publish(changes.filter((change) => change.key !== key));
      await settings.storage.remove(key);
    },
    rewrite,
    keepRefused: async (change, canSendAgain) => {
      const refused: KeptChange = { ...change, state: 'refused', canSendAgain };
      refusedChanges.set(change.key, refused);
      await rewrite(refused);
    },
    keepWaitingAgain: async (key) => {
      const refused = changes.find((change) => change.key === key && change.canSendAgain);
      if (refused === undefined) return;
      refusedChanges.delete(key);
      await rewrite({ ...refused, state: 'waiting', canSendAgain: false, serverErrors: null });
    },
  };
}
