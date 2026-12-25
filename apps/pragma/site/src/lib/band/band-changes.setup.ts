import { startOfflineExecutor } from '@tanstack/offline-transactions';
import { createTransaction } from '@tanstack/react-db';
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
import { type BandChange, createWaiter, type Waiter } from './change-waiter.utils';
import { openChangeStorage, type StorageFailure } from './change-storage.adapter';
import { sendFromOtherTab } from './other-tab-send.setup';
import {
  type ChangeMetadata,
  describeMutations,
  type KeptMutation,
  listThings,
  type RefusedChange,
} from './refused-changes.core';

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
  readonly show: () => void;
  readonly input?: unknown;
}

export interface BandChanges {
  readonly whenReady: () => Promise<void>;
  readonly change: (change: ChangeToMake) => BandChange;
  readonly sendAgain: (refused: RefusedChange) => BandChange;
  readonly noteServerAnswer: () => void;
  readonly stop: () => Promise<void>;
}

export class BandStoppedError extends Error {
  override readonly name = 'BandStoppedError';
}

const NOTHING_CHANGED: BandChange = {
  kept: Promise.resolve(),
  answered: Promise.resolve(null),
};

// @FollowsBlueprint machine-singleton
export function startBandChanges(settings: BandChangesSettings): BandChanges {
  const { queryClient, memberId, opened, requests, refusals } = settings;
  const run = createChangeRunner(settings);
  const waiters = new Map<string, Waiter>();
  const leader = createChangeLeader(settings.locks);
  let wakeUp: ReturnType<typeof setTimeout> | undefined;
  let wasCut = false;
  let isStopped = false;

  const executor = startOfflineExecutor({
    collections: opened.collections,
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
            settle: (outcome) => waiters.get(transaction.id)?.settle(outcome),
          });
        },
      ]),
    ),
    storage: openChangeStorage({
      factory: settings.factory,
      memberId,
      report: settings.report,
      onStored: (key) => waiters.get(key.slice(STORED_KEY_PREFIX.length))?.keep(),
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

  function describeThings(subject: KeptMutation) {
    const { collection, key, type } = subject;
    const row = type === 'delete' ? subject.original : subject.modified;
    return listThings(
      { collection, key, row },
      {
        findRow: (name, rowKey) => opened.rowsByName.get(name)?.find(rowKey),
        describe: (name) => BAND_LISTS[name],
      },
    );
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
        waiter.keep();
        const attempt: ChangeAttempt = {
          request,
          key,
          mutations,
          metadata: noted,
          whenDone: transaction.when('settled'),
          settle: waiter.settle,
        };
        await sendFromOtherTab(queryClient, async () => {
          if (!isStopped) await run(attempt);
        });
      },
    });
    return transaction;
  }

  function make({ request, show, input }: ChangeToMake, key: string): BandChange {
    const metadata = {
      memberId,
      madeAt: Date.now(),
      serverErrors: 0,
      tries: 0,
      isOverdueReported: false,
      things: [],
      input,
    };
    const { kept, answered, waiter } = createWaiter(() => waiters.delete(transaction.id));
    const transaction = openTransaction(request, key, metadata, waiter);
    const shown = transaction.mutate(show);
    const [subject] = describeMutations(shown.mutations);
    if (subject === undefined) {
      void transaction.commit();
      return NOTHING_CHANGED;
    }
    Object.assign(shown.metadata, { things: describeThings(subject) });
    waiters.set(transaction.id, waiter);
    shown.when('settled').catch(waiter.fail);
    transaction.commit().catch(waiter.fail);
    return { kept, answered };
  }

  function showAgain({ mutations }: RefusedChange): void {
    for (const mutation of mutations) opened.rowsByName.get(mutation.collection)?.show(mutation);
  }

  return {
    whenReady: () => executor.waitForInit(),
    change: (change) => make(change, crypto.randomUUID()),
    sendAgain: (refused) => {
      const isMaybeApplied = refused.status === SERVER_ERROR_STATUS;
      const change = make(
        {
          request: refused.request,
          show: () => showAgain(refused),
          input: refused.metadata.input,
        },
        isMaybeApplied ? refused.key : crypto.randomUUID(),
      );
      refusals.drop(refused.key);
      return change;
    },
    noteServerAnswer: () => {
      if (!wasCut) return;
      wasCut = false;
      wake();
    },
    stop: async () => {
      isStopped = true;
      clearTimeout(wakeUp);
      executor.dispose();
      for (const waiter of waiters.values()) waiter.fail(new BandStoppedError('the band stopped'));
      await leader.whenReleased();
    },
  };
}
