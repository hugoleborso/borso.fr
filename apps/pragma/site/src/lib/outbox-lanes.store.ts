import { createListeners, whenHeard } from './listeners.utils';
import { selectRetryDelay } from './live-invalidation.core';
import type { RunExclusively } from './outbox.adapter';

export type LanePass = 'finished' | 'stalled' | 'blocked';

export interface LaneRun {
  readonly pass: LanePass;
  readonly hasProgressed: boolean;
}

export interface LaneSettings {
  readonly whenReady: () => Promise<void>;
  readonly empty: (root: string, waitingSince: number) => Promise<LaneRun>;
  readonly runExclusively: RunExclusively;
  readonly wait: (milliseconds: number) => Promise<void>;
  readonly now: () => number;
}

export interface OutboxLanes {
  readonly start: (root: string) => void;
  readonly wake: () => void;
  readonly noteProgress: () => void;
}

// @FollowsBlueprint external-store-module
export function createOutboxLanes(settings: LaneSettings): OutboxLanes {
  const woken = createListeners<null>();
  const progressed = createListeners<null>();
  const running = new Set<string>();
  const asked = new Set<string>();

  const pauseLane = async (
    pass: LanePass,
    failedAttempts: number,
    progressElsewhere: Promise<void>,
  ): Promise<number> => {
    const pausedAt = settings.now();
    const wakeUps = [whenHeard(woken)];
    const isBlocked = pass === 'blocked';
    if (isBlocked) wakeUps.push(progressElsewhere);
    return await Promise.race([
      settings.wait(selectRetryDelay(failedAttempts)).then(() => pausedAt),
      ...wakeUps.map((wakeUp) => wakeUp.then(settings.now)),
    ]);
  };

  const runLane = async (root: string): Promise<void> => {
    let failedAttempts = 0;
    let waitingSince = settings.now();
    for (;;) {
      await settings.whenReady();
      asked.delete(root);
      const progressElsewhere = whenHeard(progressed);
      const { pass, hasProgressed } = await settings.runExclusively(root, () =>
        settings.empty(root, waitingSince),
      );
      const isFinished = pass === 'finished';
      if (isFinished && !asked.has(root)) return;
      if (hasProgressed) failedAttempts = 0;
      if (!isFinished) {
        waitingSince = await pauseLane(pass, failedAttempts, progressElsewhere);
        failedAttempts += 1;
      }
    }
  };

  return {
    start: (root) => {
      asked.add(root);
      if (running.has(root)) return;
      running.add(root);
      void runLane(root).finally(() => running.delete(root));
    },
    wake: () => woken.emit(null),
    noteProgress: () => progressed.emit(null),
  };
}
