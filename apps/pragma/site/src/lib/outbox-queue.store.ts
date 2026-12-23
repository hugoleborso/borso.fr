import { createListeners, type Listeners } from './listeners.utils';
import type { KeepOutcome, OutboxStorage, StoredChanges } from './outbox.adapter';
import type { DepartureLog } from './outbox-departures.utils';
import {
  compareChanges,
  EMPTY_OUTBOX,
  type KeptChange,
  type OutboxSnapshot,
  summariseOutbox,
} from './outbox.core';

export interface QueueSettings {
  readonly storage: OutboxStorage;
  readonly departures: DepartureLog;
  readonly readMemberId: () => string | null;
  readonly isOnline: () => boolean;
  readonly now: () => number;
  readonly onWithdrawn: (root: string) => void;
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
  readonly publish: () => void;
  readonly read: () => Promise<StoredChanges>;
  readonly add: (own: OwnChange) => Promise<KeepOutcome>;
  readonly withdrawCaller: (change: KeptChange) => void;
  readonly isAnsweredElsewhere: (key: string) => boolean;
  readonly forget: (change: KeptChange) => Promise<void>;
  readonly rewrite: (change: KeptChange) => Promise<KeepOutcome>;
  readonly keepRefused: (change: KeptChange, canSendAgain: boolean) => Promise<void>;
  readonly dismiss: (key: string) => Promise<void>;
  readonly keepWaitingAgain: (key: string) => Promise<void>;
}

const WITHDRAWN = { error: 'withdrawn-before-sending' } as const;
const REQUEST_TIMEOUT_STATUS = 408;

function indexByKey(changes: Iterable<KeptChange>): [string, KeptChange][] {
  return [...changes].map((change) => [change.key, change]);
}

// @FollowsBlueprint external-store-module
export function createOutboxQueue(settings: QueueSettings): OutboxQueue {
  const changed = createListeners<null>();
  const ownChanges = new Map<string, OwnChange>();
  const unsaved = new Map<string, KeptChange>();
  const answeredKeys = new Set<string>();
  let keysOnDisk: ReadonlySet<string> | null = null;
  let changes: readonly KeptChange[] = [];
  let snapshot = EMPTY_OUTBOX;

  const publish = (next: Iterable<KeptChange> = changes): void => {
    changes = [...next].toSorted(compareChanges);
    snapshot = summariseOutbox({
      changes,
      memberId: settings.readMemberId(),
      isOnline: settings.isOnline(),
      now: settings.now(),
    });
    changed.emit(null);
  };

  const rewrite = async (change: KeptChange): Promise<KeepOutcome> => {
    const own = ownChanges.get(change.key);
    if (own !== undefined) ownChanges.set(change.key, { ...own, change });
    unsaved.set(change.key, change);
    publish(new Map([...indexByKey(changes), [change.key, change]]).values());
    const outcome = await settings.storage.save(change);
    const isSaved = outcome.kind === 'kept' && unsaved.get(change.key) === change;
    if (isSaved) unsaved.delete(change.key);
    return outcome;
  };

  const withdrawCaller = (change: KeptChange): void => {
    const own = ownChanges.get(change.key);
    if (own === undefined) return;
    ownChanges.delete(change.key);
    settings.onWithdrawn(change.root);
    own.resolve(Response.json(WITHDRAWN, { status: REQUEST_TIMEOUT_STATUS }));
  };

  const read = async (): Promise<StoredChanges> => {
    const reading = await settings.storage.list();
    const stored = reading.kind === 'read' ? reading.changes : changes;
    const isRead = reading.kind === 'read';
    keysOnDisk = isRead ? new Set(stored.map((change) => change.key)) : null;
    const own = [...ownChanges.values()].map((entry) => entry.change);
    const known = new Map([...indexByKey(own), ...indexByKey(stored), ...unsaved]);
    const gone = [...known.values()].filter(settings.departures.isGone);
    for (const change of gone) {
      known.delete(change.key);
      unsaved.delete(change.key);
      void settings.storage.remove(change.key);
    }
    const settledElsewhere = [...known.values()].filter((change) => change.state === 'refused');
    for (const change of [...gone, ...settledElsewhere]) withdrawCaller(change);
    for (const key of answeredKeys) known.delete(key);
    publish(known.values());
    return reading;
  };

  const forget = async (change: KeptChange): Promise<void> => {
    answeredKeys.add(change.key);
    unsaved.delete(change.key);
    publish(changes.filter(({ key }) => key !== change.key));
    const isRemoved = await settings.storage.remove(change.key);
    if (!isRemoved) settings.departures.noteGone(change);
  };

  return {
    changed,
    ownChanges,
    changes: () => changes,
    snapshot: () => snapshot,
    publish: () => publish(),
    read,
    add: async (own) => {
      ownChanges.set(own.change.key, own);
      return await rewrite(own.change);
    },
    withdrawCaller,
    isAnsweredElsewhere: (key) => keysOnDisk?.has(key) === false && !unsaved.has(key),
    forget,
    rewrite,
    keepRefused: async (change, canSendAgain) => {
      await rewrite({ ...change, state: 'refused', canSendAgain });
    },
    dismiss: async (key) => {
      await read();
      const refused = changes.find((change) => change.key === key && change.state === 'refused');
      if (refused === undefined) return;
      settings.departures.noteGone(refused);
      await forget(refused);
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
