import { useRef, useState, useSyncExternalStore } from 'react';
import { followAnswer } from '../../lib/saving-follow-up.setup';
import {
  buildLatestTextSaveState,
  type LatestTextSaveEvent,
  type LatestTextSaveState,
  type LatestTextSaveStatus,
  planNextSave,
  reduceLatestTextSave,
  selectLastSentText,
  selectLatestTextSaveStatus,
  selectUnsentText,
  selectUntriedText,
} from './latest-text-save.utils';

export const TEXT_SAVE_PAUSE_MS = 600;

export interface LatestTextSave {
  readonly type: (text: string) => void;
  readonly flush: () => void;
  readonly retry: () => void;
  readonly status: LatestTextSaveStatus;
}

export interface LatestTextSaveOptions {
  readonly savedText: string;
  readonly save: (text: string, seenText: string | null) => Promise<unknown>;
  readonly pauseMs?: number;
  readonly onSaved?: (outcome: LatestTextSaveOutcome) => void;
}

export interface LatestTextSaveOutcome {
  readonly isSuperseded: boolean;
}

// @FollowsBlueprint hook-timer-owned-by-handlers
export function useLatestTextSave(options: LatestTextSaveOptions): LatestTextSave {
  const state = useRef<LatestTextSaveState>(buildLatestTextSaveState(options.savedText));
  const pendingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flushPending = useRef<(() => void) | null>(null);
  const showStatus = useRef<(() => void) | null>(null);

  const apply = (event: LatestTextSaveEvent): void => {
    state.current = reduceLatestTextSave(state.current, event);
    showStatus.current?.();
  };

  const clearPending = (): void => {
    clearTimeout(pendingTimer.current);
    pendingTimer.current = undefined;
    flushPending.current = null;
  };

  const send = (text: string | null, seenText = selectLastSentText(state.current)): void => {
    if (text !== null) sendSeeing(text, seenText);
  };

  const sendSeeing = (text: string, seenText: string | null): void => {
    apply({ kind: 'saveStarted', text });
    followAnswer(options.save(text, seenText), {
      onKept: () => {
        apply({ kind: 'saveKept', text });
        send(planNextSave(state.current));
      },
      onAnswered: () => {
        options.onSaved?.({ isSuperseded: text !== state.current.latestText });
        apply({ kind: 'saveSucceeded', text });
        send(planNextSave(state.current));
      },
      onRefused: () => apply({ kind: 'saveFailed', text }),
    });
  };

  const flush = (): void => {
    clearPending();
    send(selectUntriedText(state.current));
  };

  const [subscribe] = useState(() => (onStatusChange: () => void) => {
    showStatus.current = onStatusChange;
    return () => {
      showStatus.current = null;
      flushPending.current?.();
    };
  });
  const status = useSyncExternalStore(subscribe, () => selectLatestTextSaveStatus(state.current));

  return {
    type: (text) => {
      apply({ kind: 'typed', text });
      clearPending();
      flushPending.current = flush;
      pendingTimer.current = setTimeout(() => {
        clearPending();
        send(planNextSave(state.current));
      }, options.pauseMs ?? TEXT_SAVE_PAUSE_MS);
    },
    flush,
    retry: () => {
      clearPending();
      const text = selectUnsentText(state.current);
      if (text !== null) sendSeeing(text, null);
    },
    status,
  };
}
