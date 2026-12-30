import { NetworkDropError } from '../read-batch.core';
import { ChangeWaitsError } from './change-runner.setup';
import { isWakeDue } from './waiting-changes.core';

const PAUSE_AGAINST_ANSWERS_READ_BY_THE_WAKE_ITSELF_MS = 5_000;

export interface ChangeWakeSettings {
  readonly wake: () => void;
  readonly onCut: (error: NetworkDropError) => void;
}

export interface ChangeWake {
  readonly cancel: () => void;
  readonly noteCut: (error: unknown) => void;
  readonly noteFailure: (error: unknown) => void;
  readonly noteServerAnswer: () => void;
  readonly tryNowAfterCut: () => void;
  readonly stop: () => void;
}

// @FollowsBlueprint machine-singleton
export function createChangeWake({ wake, onCut }: ChangeWakeSettings): ChangeWake {
  let wakeUp: ReturnType<typeof setTimeout> | undefined;
  let wasCut = false;
  let nextWakeAt = 0;
  let isStopped = false;

  function noteCut(error: unknown): void {
    if (!(error instanceof ChangeWaitsError) || !error.isCut) return;
    wasCut = true;
    onCut(new NetworkDropError(error));
  }

  function tryNowAfterCut(): void {
    if (!wasCut) return;
    wasCut = false;
    wake();
  }

  return {
    cancel: () => clearTimeout(wakeUp),
    noteCut,
    noteFailure: (error) => {
      noteCut(error);
      if (!(error instanceof ChangeWaitsError)) return;
      const { waitMilliseconds } = error;
      if (waitMilliseconds !== null && !isStopped) wakeUp = setTimeout(wake, waitMilliseconds);
    },
    noteServerAnswer: () => {
      const now = Date.now();
      if (!isWakeDue({ wasCut, nextWakeAt }, now)) return;
      nextWakeAt = now + PAUSE_AGAINST_ANSWERS_READ_BY_THE_WAKE_ITSELF_MS;
      tryNowAfterCut();
    },
    tryNowAfterCut,
    stop: () => {
      isStopped = true;
      clearTimeout(wakeUp);
    },
  };
}
