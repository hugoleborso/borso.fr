import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import { startOfflineExecutor } from '@tanstack/offline-transactions';
import {
  createCollection,
  createTransaction,
  localOnlyCollectionOptions,
} from '@tanstack/react-db';
import type { DatabaseFactoryLike } from '../indexed-records.adapter';
import { BAND_LISTS } from './band-lists.setup';
import type { OpenedCollections } from './band-collections.setup';
import { createChangeLeader, type TabLocks } from './change-leader.adapter';
import {
  type ChangeAttempt,
  type ChangeRunnerSettings,
  ChangeWaitsError,
  createChangeRunner,
} from './change-runner.setup';
import { createListeners, whenHeard } from '../listeners.utils';
import {
  type BandChange,
  BandStoppedError,
  createWaiter,
  type Waiter,
} from './change-waiter.utils';
import { openChangeStorage, type StorageFailure } from './change-storage.adapter';
import {
  type EarlierChange,
  HANDED_OVER,
  listNamedKeys,
  selectEarlierRequest,
} from './earlier-change.core';
import { HANDED_OVER_REQUEST } from './earlier-request.setup';
import { sendFromOtherTab } from './other-tab-send.setup';
import {
  type BandDescription,
  type ChangedThing,
  type ChangeMetadata,
  describeMutations,
  describeNewChange,
  type KeptMutation,
  listThings,
  type RefusedChange,
} from './refused-changes.core';

const STORED_KEY_PREFIX = 'tx:';
const SERVER_ERROR_STATUS = 500;
const PAUSE_AGAINST_ANSWERS_READ_BY_THE_WAKE_ITSELF_MS = 5_000;

export interface BandChangesSettings extends ChangeRunnerSettings {
  readonly opened: OpenedCollections;
  readonly factory: DatabaseFactoryLike | undefined;
  readonly locks: TabLocks | undefined;
  readonly report: (failure: StorageFailure) => void;
}

export interface ChangeToMake {
  readonly request: string;
  readonly show: () => void;
  readonly input?: unknown;
  readonly noted?: Partial<Pick<ChangeMetadata, 'madeAt' | 'isOverdueReported' | 'things'>>;
}

export interface BandChanges {
  readonly whenReady: () => Promise<void>;
  readonly change: (change: ChangeToMake) => BandChange;
  readonly whenNextKept: () => Promise<void>;
  readonly listWaitingKeys: () => Promise<readonly string[]>;
  readonly canWriteOnDisk: () => boolean;
  readonly describeEarlierThings: (change: EarlierChange) => readonly ChangedThing[];
  readonly handOver: (change: EarlierChange) => BandChange;
  readonly sendAgain: (refused: RefusedChange) => BandChange;
  readonly noteServerAnswer: () => void;
  readonly stop: () => Promise<void>;
}

const NOTHING_CHANGED: BandChange = {
  kept: Promise.resolve(true),
  answered: Promise.resolve(null),
};

// @FollowsBlueprint machine-singleton
export function startBandChanges(settings: BandChangesSettings): BandChanges {
  const { queryClient, memberId, opened, refusals } = settings;
  const requests = { ...settings.requests, [HANDED_OVER]: HANDED_OVER_REQUEST };
  const run = createChangeRunner({ ...settings, requests });
  const handedOver = createCollection(
    localOnlyCollectionOptions({
      id: HANDED_OVER,
      getKey: ({ key }: { readonly key: string }) => key,
    }),
  );
  const staying = handedOver.subscribeChanges(() => undefined);
  const waiters = new Map<string, Waiter>();
  const heardKeys = new Set<string>();
  const leader = createChangeLeader(settings.locks);
  const keptNumbers = createListeners<number>();
  let lastNumber = 0;
  let wakeUp: ReturnType<typeof setTimeout> | undefined;
  let wasCut = false;
  let nextWakeAt = 0;
  let isStopped = false;

  const executor = startOfflineExecutor({
    collections: { ...opened.collections, [HANDED_OVER]: handedOver },
    mutationFns: Object.fromEntries(
      Object.keys(requests).map((request) => [
        request,
        async ({ transaction, idempotencyKey }) => {
          const whenDone = executor.waitForTransactionCompletion(transaction.id);
          void whenDone.catch(() => undefined);
          await attemptInLine({
            request,
            key: idempotencyKey,
            mutations: transaction.mutations,
            metadata: transaction.metadata,
            whenDone,
            isHeard: heardKeys.has(idempotencyKey),
            settle: (outcome) => waiters.get(transaction.id)?.settle(outcome),
          });
        },
      ]),
    ),
    storage: openChangeStorage({
      factory: settings.factory,
      memberId,
      report: settings.report,
      onStored: (key, isOnDisk) => waiters.get(key.slice(STORED_KEY_PREFIX.length))?.keep(isOnDisk),
    }),
    leaderElection: leader,
    jitter: false,
    shouldRetry: () => true,
    onUnknownMutationFn: (request, { idempotencyKey, mutations, metadata }) => {
      const attempt: ChangeAttempt = {
        request,
        key: idempotencyKey,
        mutations,
        metadata: { ...metadata },
        whenDone: Promise.resolve(),
        isHeard: false,
        settle: () => undefined,
      };
      void run(attempt).catch(() => undefined);
    },
  });

  function wake(): void {
    executor.getOnlineDetector().notifyOnline();
  }

  async function attemptInLine(attempt: ChangeAttempt): Promise<void> {
    clearTimeout(wakeUp);
    try {
      await run(attempt);
    } catch (error) {
      if (error instanceof ChangeWaitsError) {
        wasCut ||= error.isCut;
        const { waitMilliseconds } = error;
        if (waitMilliseconds !== null && !isStopped) wakeUp = setTimeout(wake, waitMilliseconds);
      }
      throw error;
    }
  }

  const band: BandDescription = {
    findRow: (name, key) => opened.rowsByName.get(name)?.find(key),
    describe: (name) => BAND_LISTS[name],
  };

  function describeThings(subject: KeptMutation): readonly ChangedThing[] {
    const { collection, key, type } = subject;
    const row = type === 'delete' ? subject.original : subject.modified;
    return listThings({ collection, key, row }, band);
  }

  function describeEarlierThings(change: EarlierChange): readonly ChangedThing[] {
    return listNamedKeys(change).reduce<readonly ChangedThing[]>((things, key) => {
      const collection = BAND_COLLECTION_NAMES.find((name) => band.findRow(name, key));
      if (collection === undefined) return things;
      return listThings({ collection, key, row: band.findRow(collection, key) }, band, things);
    }, []);
  }

  function openTransaction(request: string, key: string, metadata: ChangeMetadata, waiter: Waiter) {
    if (executor.isOfflineEnabled) {
      return executor.createOfflineTransaction({
        mutationFnName: request,
        autoCommit: false,
        idempotencyKey: key,
        metadata,
      });
    }
    const transaction = createTransaction({
      autoCommit: false,
      metadata: { ...metadata },
      mutationFn: async ({ transaction: { mutations, metadata: noted } }) => {
        waiter.keep(false);
        const attempt: ChangeAttempt = {
          request,
          key,
          mutations,
          metadata: noted,
          whenDone: transaction.when('settled'),
          isHeard: heardKeys.has(key),
          settle: waiter.settle,
        };
        await sendFromOtherTab(queryClient, async () => {
          if (!isStopped) await run(attempt);
        });
      },
    });
    return transaction;
  }

  function make({ request, show, input, noted }: ChangeToMake, key: string): BandChange {
    const metadata = { ...describeNewChange(memberId, Date.now(), input), ...noted };
    lastNumber += 1;
    const number = lastNumber;
    const { kept, answered, waiter } = createWaiter(
      () => {
        waiters.delete(transaction.id);
        heardKeys.delete(key);
      },
      () => keptNumbers.emit(number),
    );
    const transaction = openTransaction(request, key, metadata, waiter);
    const shown = transaction.mutate(show);
    const isNothingChanged = shown.mutations.length === 0;
    if (isNothingChanged) {
      void transaction.commit();
      heardKeys.delete(key);
      return NOTHING_CHANGED;
    }
    const isNew = request !== HANDED_OVER;
    if (isNew) {
      const [things = []] = describeMutations(shown.mutations).map(describeThings);
      Object.assign(shown.metadata, { things });
    }
    waiters.set(transaction.id, waiter);
    shown.when('settled').catch(waiter.fail);
    transaction.commit().catch(waiter.fail);
    return { kept, answered };
  }

  function showAgain({ request, key, mutations }: RefusedChange): void {
    const isHandedOver = request === HANDED_OVER;
    if (isHandedOver) {
      handedOver.insert({ key });
      return;
    }
    for (const mutation of mutations) opened.rowsByName.get(mutation.collection)?.show(mutation);
  }

  return {
    whenReady: () => executor.waitForInit(),
    change: (change) => {
      const key = crypto.randomUUID();
      heardKeys.add(key);
      return make(change, key);
    },
    whenNextKept: async () => {
      const lastBefore = lastNumber;
      await whenHeard(keptNumbers, (number) => number > lastBefore);
    },
    listWaitingKeys: async () => {
      const waiting = await executor.peekOutbox();
      return waiting.map(({ idempotencyKey }) => idempotencyKey);
    },
    canWriteOnDisk: () => executor.isOfflineEnabled,
    describeEarlierThings,
    handOver: (change) =>
      make(
        {
          request: HANDED_OVER,
          show: () => void handedOver.insert({ key: change.key }),
          input: selectEarlierRequest(change),
          noted: {
            madeAt: change.madeAt,
            isOverdueReported: change.isOverdueReported,
            things: [...describeEarlierThings(change)],
          },
        },
        change.key,
      ),
    sendAgain: (refused) => {
      const isMaybeApplied = refused.status === SERVER_ERROR_STATUS;
      const change = make(
        {
          request: refused.request,
          show: () => showAgain(refused),
          input: refused.metadata.input,
          noted: { things: refused.metadata.things },
        },
        isMaybeApplied ? refused.key : crypto.randomUUID(),
      );
      refusals.drop(refused.key);
      return change;
    },
    noteServerAnswer: () => {
      const isTooSoon = Date.now() < nextWakeAt;
      if (!wasCut || isTooSoon) return;
      wasCut = false;
      nextWakeAt = Date.now() + PAUSE_AGAINST_ANSWERS_READ_BY_THE_WAKE_ITSELF_MS;
      wake();
    },
    stop: async () => {
      isStopped = true;
      clearTimeout(wakeUp);
      executor.dispose();
      staying.unsubscribe();
      void handedOver.cleanup({ dependents: true }).catch(() => undefined);
      for (const waiter of waiters.values()) waiter.fail(new BandStoppedError('the band stopped'));
      await leader.whenReleased();
    },
  };
}
