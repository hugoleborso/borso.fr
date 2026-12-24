import type { OutboxStorage, RunExclusively } from './outbox.adapter';
import {
  buildSetAsideAnswer,
  buildWaitingChange,
  type ChangeRequest,
  EMPTY_OUTBOX,
  isLate,
  judgeAttempt,
  judgeServerError,
  type KeptChange,
  LATE_CHECK_AFTER_MS,
  type OutboxAlert,
  type OutboxSnapshot,
  readFinalAnswer,
  selectNewlyOverdue,
  selectSettlement,
  selectWaitingChanges,
  type SettledChange,
  type Settlement,
} from './outbox.core';
import { noteKeptRefusal } from './kept-refusal.store';
import { whenHeard } from './listeners.utils';
import { createOutboxAlerts } from './outbox-alerts.utils';
import { createOutdatedRoots } from './outdated-roots.utils';
import type { DeviceNotes } from './device-notes.utils';
import { type AttemptSettings, readAnswer, sendWithinDeadline } from './outbox-attempt.utils';
import { createDepartureLog } from './outbox-departures.utils';
import { createStallLog } from './outbox-stalls.utils';
import { createOutboxLanes, type LanePass, type LaneRun } from './outbox-lanes.store';
import { createOutboxOpening } from './outbox-opening.store';
import { createOutboxQueue, type OwnChange } from './outbox-queue.store';
import {
  hasLaterChange,
  selectNextChange,
  selectReplacedRefusals,
  selectSentAgain,
  selectWithdrawals,
  type Withdrawal,
} from './outbox-rows.core';

export interface OutboxSettings extends AttemptSettings {
  readonly storage: OutboxStorage;
  readonly notes: DeviceNotes;
  readonly runExclusively: RunExclusively;
  readonly readMemberId: () => string | null;
  readonly isOnline: () => boolean;
  readonly now: () => number;
  readonly createKey: () => string;
  readonly buildSessionEndedResponse: () => Response;
}

export interface Outbox {
  readonly subscribe: (listener: () => void) => () => void;
  readonly read: () => OutboxSnapshot;
  readonly listWaiting: () => readonly KeptChange[];
  readonly readOnServer: () => OutboxSnapshot;
  readonly load: () => Promise<void>;
  readonly leave: (request: ChangeRequest) => Promise<Response> | null;
  readonly resume: () => void;
  readonly noteServerAnswer: () => void;
  readonly releaseCallers: () => void;
  readonly refresh: () => void;
  readonly readAgain: () => Promise<void>;
  readonly dismissRefusal: (key: string) => Promise<void>;
  readonly sendAgain: (key: string) => Promise<void>;
  readonly whenNothingWaits: (roots: readonly string[]) => Promise<void>;
  readonly whenAnsweredOrKept: (saving: Promise<unknown>) => Promise<void>;
  readonly onAlert: (listener: (alert: OutboxAlert) => void) => () => void;
  readonly onRootOutdated: (listener: (root: string) => void) => () => void;
}

// @FollowsBlueprint external-store-module
export function createOutbox(settings: OutboxSettings): Outbox {
  const alerts = createOutboxAlerts(settings.notes);
  const outdatedRoots = createOutdatedRoots();
  const departures = createDepartureLog(settings.notes, settings.now);
  const stalls = createStallLog(settings.notes, settings.createKey());
  const queue = createOutboxQueue({ ...settings, departures, onWithdrawn: outdatedRoots.add });
  const { ownChanges, publish } = queue;
  const unsavedKeys = new Set<string>();
  let lastSequence = 0;
  let lastSavedSequence = 0;

  const refuseRestored = async (
    change: KeptChange,
    status: number | null,
    canSendAgain = false,
  ): Promise<void> => {
    alerts.raise({ kind: 'refused', change, status });
    const isAnswered = status !== null;
    if (isAnswered) alerts.deliver();
    outdatedRoots.add(change.root);
    await queue.keepRefused(change, canSendAgain);
  };

  const settleBy: Record<Settlement, (settled: SettledChange) => Promise<void>> = {
    forget: async ({ change }) => await queue.forget(change),
    'keep-refusal': async ({ change, response, isSetAside }) => {
      const isHeardByItsCaller = !isSetAside;
      if (isHeardByItsCaller) noteKeptRefusal(response, change.key);
      await queue.keepRefused(change, isSetAside);
    },
    'refuse-restored': async ({ change, response, isSetAside }) =>
      await refuseRestored(change, response.status, isSetAside),
    'forget-restored': async ({ change }) => {
      outdatedRoots.add(change.root);
      await queue.forget(change);
    },
  };

  const settle = async (settled: SettledChange): Promise<void> => {
    const { response, isSetAside } = settled;
    const isRefused = isSetAside || judgeAttempt(response.status) === 'refused';
    const refusedWith = isRefused ? await readAnswer(response) : undefined;
    const change = { ...settled.change, refusedWith };
    const own = ownChanges.get(change.key);
    ownChanges.delete(change.key);
    own?.resolve(isSetAside ? buildSetAsideAnswer() : response);
    const isLateRefusal = isRefused && (isSetAside || isLate(change, settings.now()));
    const isBehind = own?.wasDelayed === true || hasLaterChange(queue.changes(), change);
    const isOutdated = isLateRefusal || isBehind;
    if (isOutdated) outdatedRoots.add(change.root);
    await settleBy[selectSettlement({ isRefused, isRestored: own === undefined })]({
      ...settled,
      change,
    });
    const replaced = isRefused ? [] : selectReplacedRefusals(queue.changes(), change);
    for (const { key } of replaced) await queue.dismiss(key);
  };

  const markDelayed = (key: string): void => {
    const own = ownChanges.get(key);
    if (own !== undefined) ownChanges.set(key, { ...own, wasDelayed: true });
  };

  const withdraw = async ({ change, canSendAgain }: Withdrawal): Promise<void> => {
    queue.withdrawCaller(change);
    await refuseRestored(change, null, canSendAgain);
  };

  const sendNext = async (next: KeptChange): Promise<LanePass | 'answered'> => {
    const outcome = await sendWithinDeadline(settings, next);
    const isReached = outcome.kind !== 'dropped';
    if (isReached) alerts.deliver();
    if (outcome.kind === 'session-ended') return 'finished';
    const isAnswered = outcome.kind === 'answered';
    if (isAnswered) {
      const isResent = ownChanges.get(next.key)?.wasDelayed ?? true;
      const response = readFinalAnswer(next, outcome.response, isResent);
      const { change, isSetAside } = judgeServerError(next, response.status, settings.now());
      const isSettled = isSetAside || judgeAttempt(response.status) !== 'retry';
      if (isSettled) {
        await settle({ change, response, isSetAside });
        return 'answered';
      }
      const isCounted = change !== next;
      if (isCounted) await queue.rewrite(change);
    }
    markDelayed(next.key);
    stalls.noteStalled(next.root, settings.now());
    publish();
    return 'stalled';
  };

  const emptyLane = async (root: string, waitingSince: number): Promise<LaneRun> => {
    let hasProgressed = false;
    for (;;) {
      await queue.read();
      const memberId = settings.readMemberId();
      const selectOpen = (): KeptChange[] =>
        selectWaitingChanges(queue.changes(), memberId).filter(
          (change) => change.root === root && !queue.isAnsweredElsewhere(change.key),
        );
      for (const change of selectNewlyOverdue(selectOpen(), settings.now())) {
        alerts.raise({ kind: 'overdue', change });
        await queue.rewrite({ ...change, isOverdueReported: true });
      }
      const isOnline = settings.isOnline();
      const withdrawals = selectWithdrawals(
        isOnline ? selectOpen() : [],
        departures.listLeft(root),
        settings.now(),
      );
      for (const withdrawal of withdrawals) await withdraw(withdrawal);
      const next = selectNextChange(queue.changes(), memberId, root);
      const isEmptied = next.kind === 'none';
      if (isEmptied) outdatedRoots.announce(root);
      if (!isOnline || next.kind === 'none') return { pass: 'finished', hasProgressed };
      if (next.kind === 'blocked') return { pass: 'blocked', hasProgressed };
      if (unsavedKeys.has(next.change.key)) return { pass: 'finished', hasProgressed };
      const isTriedElsewhere = stalls.hasStalledElsewhere(root, waitingSince);
      if (isTriedElsewhere) return { pass: 'stalled', hasProgressed };
      departures.noteLeft(next.change);
      const pass = await sendNext(next.change);
      if (pass !== 'answered') return { pass, hasProgressed };
      stalls.forget(root);
      hasProgressed = true;
      lanes.noteProgress();
    }
  };

  const lanes = createOutboxLanes({
    whenReady: () => opening.whenDecided(),
    empty: emptyLane,
    runExclusively: settings.runExclusively,
    wait: settings.wait,
    now: settings.now,
  });

  const startLanes = (): void => {
    for (const root of queue.snapshot().waitingRoots) lanes.start(root);
  };

  const lookAgainOnceLate = async (): Promise<void> => {
    await settings.wait(LATE_CHECK_AFTER_MS);
    publish();
  };

  const release = (): void => {
    lanes.wake();
    startLanes();
  };

  const resume = (): void => {
    publish();
    opening.retry();
    release();
  };

  const opening = createOutboxOpening({
    read: queue.read,
    wait: settings.wait,
    onRead: () => {
      resume();
      void lookAgainOnceLate();
    },
    onUnreadable: (error) => alerts.raise({ kind: 'not-read', error }),
  });

  const keep = async (own: OwnChange): Promise<void> => {
    const { change } = own;
    unsavedKeys.add(change.key);
    const outcome = await queue.add(own);
    unsavedKeys.delete(change.key);
    lastSavedSequence = Math.max(lastSavedSequence, change.sequence);
    const isAtRisk = outcome.kind === 'not-kept';
    if (isAtRisk) alerts.raise({ kind: 'not-kept', change, error: outcome.error });
    lanes.start(change.root);
    publish();
    const sentAgain = isAtRisk ? [] : selectSentAgain(queue.changes(), change);
    for (const { key } of sentAgain) await queue.dismiss(key);
    await lookAgainOnceLate();
  };

  const whenSavedAfter = async (sequence: number): Promise<void> => {
    const isStillUnsaved = lastSavedSequence <= sequence;
    if (isStillUnsaved) await whenHeard(queue.changed, () => lastSavedSequence > sequence);
    const canStillBeAnswered = settings.isOnline();
    if (canStillBeAnswered) await settings.wait(LATE_CHECK_AFTER_MS);
  };

  return {
    subscribe: queue.changed.add,
    read: queue.snapshot,
    listWaiting: () => selectWaitingChanges(queue.changes(), settings.readMemberId()),
    readOnServer: () => EMPTY_OUTBOX,
    load: opening.whenDecided,
    leave: (request) => {
      const memberId = settings.readMemberId();
      if (memberId === null) return null;
      const change = buildWaitingChange(request, {
        key: settings.createKey(),
        memberId,
        madeAt: settings.now(),
        known: [...queue.changes(), ...departures.listLeft(request.root)],
        lastSequence,
      });
      lastSequence = change.sequence;
      return new Promise((resolve) => {
        void keep({ change, resolve, wasDelayed: !settings.isOnline() });
      });
    },
    resume,
    noteServerAnswer: alerts.deliver,
    releaseCallers: () => {
      const released = [...ownChanges.values()];
      ownChanges.clear();
      publish();
      for (const own of released) own.resolve(settings.buildSessionEndedResponse());
    },
    refresh: publish,
    readAgain: async () => {
      await queue.read();
      startLanes();
      await lookAgainOnceLate();
    },
    dismissRefusal: async (key) => {
      await queue.dismiss(key);
      release();
    },
    sendAgain: async (key) => {
      await queue.keepWaitingAgain(key);
      release();
    },
    whenNothingWaits: async (roots) => {
      await opening.whenReadOnce();
      const isClear = (): boolean =>
        !queue.snapshot().waitingRoots.some((root) => roots.includes(root));
      const isHeldUp = !isClear();
      if (isHeldUp) await whenHeard(queue.changed, isClear);
    },
    whenAnsweredOrKept: async (saving) => {
      await Promise.race([saving, whenSavedAfter(lastSequence)]);
    },
    onAlert: alerts.onAlert,
    onRootOutdated: outdatedRoots.onAnnounced,
  };
}
