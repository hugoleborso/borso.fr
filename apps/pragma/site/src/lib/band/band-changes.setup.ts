import { startOfflineExecutor } from '@tanstack/offline-transactions';
import {
  createCollection,
  createTransaction,
  localOnlyCollectionOptions,
} from '@tanstack/react-db';
import type { DatabaseFactoryLike } from '../indexed-records.adapter';
import type { OpenedCollections } from './band-collections.setup';
import { createChangeLeader, type TabLocks } from './change-leader.adapter';
import {
  type ChangeAttempt,
  type ChangeRunnerSettings,
  createChangeRunner,
} from './change-runner.setup';
import { createThingFinder, type NamedRow } from './changed-things.setup';
import { createChangeWake } from './change-wake.setup';
import { createListeners, whenHeard } from '../listeners.utils';
import {
  type BandChange,
  BandStoppedError,
  createWaiter,
  type Waiter,
} from './change-waiter.utils';
import { openChangeStorage, type StorageFailure } from './change-storage.adapter';
import { type EarlierChange, HANDED_OVER, selectEarlierRequest } from './earlier-change.core';
import { HANDED_OVER_REQUEST } from './earlier-request.setup';
import { sendFromOtherTab } from './other-tab-send.setup';
import { openTabNews } from './tab-news.adapter';
import { createWaitingChanges } from './waiting-changes.setup';
import {
  nameWhatIsSeenNow,
  type ChangedThing,
  type ChangeMetadata,
  describeNewChange,
  type RefusedChange,
} from './refused-changes.core';
import { showRefusedAgain } from './refused-changes.setup';

const STORED_KEY_PREFIX = 'tx:';
const SERVER_ERROR_STATUS = 500;

export interface BandChangesSettings extends ChangeRunnerSettings {
  readonly opened: OpenedCollections;
  readonly factory: DatabaseFactoryLike | undefined;
  readonly locks: TabLocks | undefined;
  readonly report: (failure: StorageFailure) => void;
}

export interface ChangeToMake {
  readonly request: string;
  readonly show: (() => void) | null;
  readonly about?: NamedRow | undefined;
  readonly input?: unknown;
  readonly noted?: Partial<Pick<ChangeMetadata, 'madeAt' | 'isOverdueReported' | 'things'>>;
}

export interface BandChanges {
  readonly whenReady: () => Promise<void>;
  readonly change: (change: ChangeToMake) => BandChange;
  readonly whenNextKept: () => Promise<void>;
  readonly listWaitingKeys: () => Promise<readonly string[]>;
  readonly countWaiting: (isOnline: boolean) => number;
  readonly onWaitingChange: (listener: () => void) => () => void;
  readonly whenWaitingLeft: () => Promise<void>;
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
  const waiting = createWaitingChanges(
    new Set([...Object.keys(opened.collections), HANDED_OVER]),
    settings.report,
  );
  const { describeEarlierThings, listThingsBehind } = createThingFinder(opened);
  const run = createChangeRunner({ ...settings, requests });
  const rowless = createCollection(
    localOnlyCollectionOptions({
      id: HANDED_OVER,
      getKey: ({ key }: { readonly key: string }) => key,
    }),
  );
  const staying = rowless.subscribeChanges(() => undefined);
  const waiters = new Map<string, Waiter>();
  const heardKeys = new Set<string>();
  const leader = createChangeLeader(settings.locks);
  const keptNumbers = createListeners<number>();
  let lastNumber = 0;
  let isStopped = false;

  const storage = openChangeStorage({
    factory: settings.factory,
    memberId,
    report: settings.report,
    onStored: (key, isOnDisk) => waiters.get(key.slice(STORED_KEY_PREFIX.length))?.keep(isOnDisk),
    onListed: waiting.noteStored,
    onWritten: () => tabNews.tell(),
  });
  const tabNews = openTabNews(() => {
    if (!executor.isOfflineEnabled) void storage.keys();
  });

  const executor = startOfflineExecutor({
    collections: { ...opened.collections, [HANDED_OVER]: rowless },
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
            isRestored: request === HANDED_OVER || !waiters.has(transaction.id),
            settle: (outcome) => waiters.get(transaction.id)?.settle(outcome),
          });
        },
      ]),
    ),
    storage,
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
        isRestored: true,
        settle: () => undefined,
      };
      void run(attempt).catch(() => undefined);
    },
  });

  const changeWake = createChangeWake({
    wake: () => executor.getOnlineDetector().notifyOnline(),
    onCut: waiting.giveUp,
  });

  async function attemptInLine(attempt: ChangeAttempt): Promise<void> {
    changeWake.cancel();
    try {
      await run(attempt);
    } catch (error) {
      changeWake.noteFailure(error);
      throw error;
    }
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
          isRestored: false,
          settle: waiter.settle,
        };
        await sendFromOtherTab(queryClient, async () => {
          if (isStopped) return;
          await run(attempt).catch((error: unknown) => {
            changeWake.noteCut(error);
            throw error;
          });
        });
      },
    });
    return transaction;
  }

  function make({ request, show, about, input, noted }: ChangeToMake, key: string): BandChange {
    const metadata = { ...describeNewChange(memberId, Date.now(), input), ...noted };
    lastNumber += 1;
    const number = lastNumber;
    const { kept, answered, waiter } = createWaiter(
      () => {
        waiters.delete(transaction.id);
        waiting.forgetMade(transaction.id);
        heardKeys.delete(key);
      },
      () => keptNumbers.emit(number),
    );
    const transaction = openTransaction(request, key, metadata, waiter);
    const shown = transaction.mutate(show ?? (() => void rowless.insert({ key })));
    const isNothingChanged = shown.mutations.length === 0;
    if (isNothingChanged) {
      void transaction.commit();
      heardKeys.delete(key);
      return NOTHING_CHANGED;
    }
    const isDescribed = request !== HANDED_OVER && (show !== null || about !== undefined);
    if (isDescribed) {
      Object.assign(shown.metadata, { things: listThingsBehind(about, shown.mutations) });
    }
    waiters.set(transaction.id, waiter);
    waiting.noteMade(transaction.id, metadata.madeAt);
    shown.when('settled').catch(waiter.fail);
    transaction.commit().catch(waiter.fail);
    return { kept, answered };
  }

  return {
    whenReady: async () => {
      await executor.waitForInit();
      if (!executor.isOfflineEnabled) await storage.keys();
    },
    countWaiting: waiting.count,
    onWaitingChange: waiting.onChange,
    whenWaitingLeft: async () => {
      const whenLeft = waiting.whenLeft();
      changeWake.tryNowAfterCut();
      await whenLeft;
    },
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
      const stored = await executor.peekOutbox();
      return stored.map(({ idempotencyKey }) => idempotencyKey);
    },
    canWriteOnDisk: () => executor.isOfflineEnabled,
    describeEarlierThings,
    handOver: (change) =>
      make(
        {
          request: HANDED_OVER,
          show: null,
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
      const isRowless = refused.request === HANDED_OVER || refused.mutations.length === 0;
      const { mutations } = refused;
      const { seeNow } = settings.requests[refused.request] ?? {};
      const change = make(
        {
          request: refused.request,
          show: isRowless ? null : () => showRefusedAgain(opened.rowsByName, refused),
          input: nameWhatIsSeenNow(
            refused.metadata.input,
            seeNow && ((input) => seeNow({ mutations, input }, opened.collections)),
          ),
          noted: { things: refused.metadata.things },
        },
        isMaybeApplied ? refused.key : crypto.randomUUID(),
      );
      refusals.drop(refused.key);
      return change;
    },
    noteServerAnswer: changeWake.noteServerAnswer,
    stop: async () => {
      isStopped = true;
      const stopped = new BandStoppedError('the band stopped');
      waiting.giveUp(stopped);
      changeWake.stop();
      executor.dispose();
      tabNews.close();
      staying.unsubscribe();
      void rowless.cleanup({ dependents: true }).catch(() => undefined);
      for (const waiter of waiters.values()) waiter.fail(stopped);
      await leader.whenReleased();
    },
  };
}
