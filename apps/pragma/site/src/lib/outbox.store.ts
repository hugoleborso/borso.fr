import type { KeepOutcome, OutboxStorage, RunExclusively } from './outbox.adapter';
import {
  type ChangeRequest,
  compareChanges,
  countServerFailures,
  EMPTY_OUTBOX,
  hasLaterChange,
  isExpired,
  isLate,
  isOverdue,
  judgeAttempt,
  type KeptChange,
  LATE_CHECK_AFTER_MS,
  mergeChanges,
  type OutboxAlert,
  type OutboxSnapshot,
  readFinalAnswer,
  selectNextChange,
  selectSettlement,
  selectWaitingChanges,
  type Settlement,
  summariseOutbox,
} from './outbox.core';
import { createListeners, whenHeard } from './listeners.utils';
import { createOutdatedRoots } from './outdated-roots.utils';
import { createOutboxLanes, type LanePass, type LaneRun } from './outbox-lanes.store';

export type OutboxAttempt =
  | { readonly kind: 'answered'; readonly response: Response }
  | { readonly kind: 'dropped'; readonly error: unknown }
  | { readonly kind: 'session-ended' };

export interface OutboxSettings {
  readonly storage: OutboxStorage;
  readonly send: (change: KeptChange) => Promise<OutboxAttempt>;
  readonly runExclusively: RunExclusively;
  readonly readMemberId: () => string | null;
  readonly isOnline: () => boolean;
  readonly now: () => number;
  readonly wait: (milliseconds: number) => Promise<void>;
  readonly createKey: () => string;
  readonly buildSessionEndedResponse: () => Response;
}

export interface Outbox {
  readonly subscribe: (listener: () => void) => () => void;
  readonly read: () => OutboxSnapshot;
  readonly readOnServer: () => OutboxSnapshot;
  readonly load: () => Promise<void>;
  readonly leave: (request: ChangeRequest) => Promise<Response> | null;
  readonly resume: () => void;
  readonly releaseCallers: () => void;
  readonly refresh: () => void;
  readonly dismissRefusal: (key: string) => Promise<void>;
  readonly sendAgain: (key: string) => Promise<void>;
  readonly whenNothingWaits: (roots: readonly string[]) => Promise<void>;
  readonly whenAnsweredOrKept: (saving: Promise<unknown>) => Promise<void>;
  readonly onAlert: (listener: (alert: OutboxAlert) => void) => () => void;
  readonly onRootOutdated: (listener: (root: string) => void) => () => void;
}

interface OwnChange {
  readonly change: KeptChange;
  readonly resolve: (response: Response) => void;
  readonly wasDelayed: boolean;
}

interface SettledChange {
  readonly change: KeptChange;
  readonly response: Response;
  readonly hasGivenUp: boolean;
}

const LONGEST_ANSWER_WAIT_MS = 30_000;

// @FollowsBlueprint external-store-module
export function createOutbox(settings: OutboxSettings): Outbox {
  const changed = createListeners<null>();
  const alerts = createListeners<OutboxAlert>();
  const outdatedRoots = createOutdatedRoots();
  const ownChanges = new Map<string, OwnChange>();
  const refusedChanges = new Map<string, KeptChange>();
  const unsavedKeys = new Set<string>();
  const answeredKeys = new Set<string>();
  const serverFailures = new Map<string, number>();
  const overdueKeys = new Set<string>();
  let changes: readonly KeptChange[] = [];
  let snapshot = EMPTY_OUTBOX;
  let lastSequence = 0;
  let lastSavedSequence = 0;
  let loading: Promise<void> | null = null;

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

  const readQueue = async (): Promise<readonly KeptChange[]> => {
    const stored = await settings.storage.list();
    const own = [
      ...refusedChanges.values(),
      ...[...ownChanges.values()].map((entry) => entry.change),
    ];
    publish(mergeChanges(stored, own).filter((change) => !answeredKeys.has(change.key)));
    return changes;
  };

  const forget = async (key: string): Promise<void> => {
    answeredKeys.add(key);
    refusedChanges.delete(key);
    publish(changes.filter((change) => change.key !== key));
    await settings.storage.remove(key);
  };

  const keepRefused = async (change: KeptChange, canSendAgain = false): Promise<void> => {
    const refused: KeptChange = { ...change, state: 'refused', canSendAgain };
    refusedChanges.set(change.key, refused);
    publish(changes.map((current) => (current.key === change.key ? refused : current)));
    await settings.storage.save(refused);
  };

  const refuseRestored = async (
    change: KeptChange,
    status: number | null,
    canSendAgain = false,
  ): Promise<void> => {
    alerts.emit({ kind: 'refused', change, status });
    const refusal = keepRefused(change, canSendAgain);
    outdatedRoots.add(change.root);
    await refusal;
  };

  const settleBy: Record<Settlement, (settled: SettledChange) => Promise<void>> = {
    forget: async ({ change }) => await forget(change.key),
    'keep-refusal': async ({ change, hasGivenUp }) => {
      const refusal = keepRefused(change, hasGivenUp);
      outdatedRoots.add(change.root);
      await refusal;
    },
    'refuse-restored': async ({ change, response, hasGivenUp }) =>
      await refuseRestored(change, response.status, hasGivenUp),
    'forget-restored': async ({ change }) => {
      const forgotten = forget(change.key);
      outdatedRoots.add(change.root);
      await forgotten;
    },
  };

  const settle = async (settled: SettledChange): Promise<void> => {
    const { change, response, hasGivenUp } = settled;
    const own = ownChanges.get(change.key);
    ownChanges.delete(change.key);
    serverFailures.delete(change.key);
    own?.resolve(response);
    const isOutdated = own?.wasDelayed === true || hasLaterChange(changes, change);
    if (isOutdated) outdatedRoots.add(change.root);
    const settlement = selectSettlement({
      isRefused: hasGivenUp || judgeAttempt(response.status) === 'refused',
      isRestored: own === undefined,
      hasScreenMovedOn: hasGivenUp || own?.wasDelayed === true || isLate(change, settings.now()),
    });
    await settleBy[settlement](settled);
  };

  const attempt = async (change: KeptChange): Promise<OutboxAttempt> =>
    await Promise.race([
      settings.send(change),
      settings
        .wait(LONGEST_ANSWER_WAIT_MS)
        .then((): OutboxAttempt => ({ kind: 'dropped', error: new Error('no-answer') })),
    ]);

  const markDelayed = (key: string): void => {
    const own = ownChanges.get(key);
    if (own !== undefined) ownChanges.set(key, { ...own, wasDelayed: true });
  };

  const reportOverdue = (change: KeptChange): void => {
    if (overdueKeys.has(change.key) || !isOverdue(change, settings.now())) return;
    overdueKeys.add(change.key);
    alerts.emit({ kind: 'overdue', change });
  };

  const sendNext = async (change: KeptChange): Promise<LanePass | 'answered'> => {
    const isAbandoned = isExpired(change, settings.now()) && !ownChanges.has(change.key);
    if (isAbandoned) {
      await refuseRestored(change, null);
      return 'answered';
    }
    const outcome = await attempt(change);
    if (outcome.kind === 'session-ended') return 'finished';
    const isAnswered = outcome.kind === 'answered';
    if (isAnswered) {
      const isResent = ownChanges.get(change.key)?.wasDelayed ?? true;
      const response = readFinalAnswer(change, outcome.response, isResent);
      const judged = countServerFailures(response.status, serverFailures.get(change.key) ?? 0);
      serverFailures.set(change.key, judged.failures);
      if (judged.isSettled) {
        await settle({ change, response, hasGivenUp: judged.hasGivenUp });
        return 'answered';
      }
    }
    markDelayed(change.key);
    publish();
    return 'stalled';
  };

  const emptyLane = async (root: string): Promise<LaneRun> => {
    let hasProgressed = false;
    for (;;) {
      const waiting = selectWaitingChanges(await readQueue(), settings.readMemberId());
      waiting.forEach(reportOverdue);
      const next = selectNextChange(waiting, root);
      const isEmptied = next.kind === 'none';
      if (isEmptied) outdatedRoots.announce(root);
      if (!settings.isOnline() || next.kind === 'none') return { pass: 'finished', hasProgressed };
      if (next.kind === 'blocked') return { pass: 'blocked', hasProgressed };
      if (unsavedKeys.has(next.change.key)) return { pass: 'finished', hasProgressed };
      const pass = await sendNext(next.change);
      if (pass !== 'answered') return { pass, hasProgressed };
      hasProgressed = true;
      lanes.noteProgress();
    }
  };

  const lanes = createOutboxLanes({
    empty: emptyLane,
    runExclusively: settings.runExclusively,
    wait: settings.wait,
  });

  const resume = (): void => {
    publish();
    lanes.wake();
    for (const root of snapshot.waitingRoots) lanes.start(root);
  };

  const keep = async (change: KeptChange): Promise<void> => {
    unsavedKeys.add(change.key);
    const outcome: KeepOutcome = await settings.storage.save(change);
    unsavedKeys.delete(change.key);
    lastSavedSequence = Math.max(lastSavedSequence, change.sequence);
    const isAtRisk = outcome.kind === 'not-kept';
    if (isAtRisk) alerts.emit({ kind: 'not-kept', change, error: outcome.error });
    lanes.start(change.root);
    publish();
    await settings.wait(LATE_CHECK_AFTER_MS);
    publish();
  };

  const load = (): Promise<void> => {
    loading ??= readQueue().then(resume);
    return loading;
  };

  const whenSavedAfter = async (sequence: number): Promise<void> => {
    const isStillUnsaved = lastSavedSequence <= sequence;
    if (isStillUnsaved) await whenHeard(changed, () => lastSavedSequence > sequence);
    const canStillBeAnswered = settings.isOnline();
    if (canStillBeAnswered) await settings.wait(LATE_CHECK_AFTER_MS);
  };

  return {
    subscribe: changed.add,
    read: () => snapshot,
    readOnServer: () => EMPTY_OUTBOX,
    load,
    leave: (request) => {
      const memberId = settings.readMemberId();
      if (memberId === null) return null;
      lastSequence = Math.max(lastSequence + 1, settings.now());
      const change: KeptChange = {
        ...request,
        key: settings.createKey(),
        memberId,
        sequence: lastSequence,
        madeAt: settings.now(),
        state: 'waiting',
        canSendAgain: false,
      };
      const answer = new Promise<Response>((resolve) => {
        ownChanges.set(change.key, { change, resolve, wasDelayed: !settings.isOnline() });
      });
      publish([...changes, change].toSorted(compareChanges));
      void keep(change);
      return answer;
    },
    resume,
    releaseCallers: () => {
      const released = [...ownChanges.values()];
      ownChanges.clear();
      publish();
      for (const own of released) own.resolve(settings.buildSessionEndedResponse());
    },
    refresh: () => {
      publish();
    },
    dismissRefusal: forget,
    sendAgain: async (key) => {
      const refused = changes.find((change) => change.key === key && change.canSendAgain);
      if (refused === undefined) return;
      const waiting: KeptChange = { ...refused, state: 'waiting', canSendAgain: false };
      refusedChanges.delete(key);
      publish(changes.map((change) => (change.key === key ? waiting : change)));
      await settings.storage.save(waiting);
      lanes.start(waiting.root);
    },
    whenNothingWaits: async (roots) => {
      await load();
      const isClear = (): boolean => !snapshot.waitingRoots.some((root) => roots.includes(root));
      const isHeldUp = !isClear();
      if (isHeldUp) await whenHeard(changed, isClear);
    },
    whenAnsweredOrKept: async (saving) => {
      await Promise.race([saving, whenSavedAfter(lastSequence)]);
    },
    onAlert: alerts.add,
    onRootOutdated: outdatedRoots.onAnnounced,
  };
}
