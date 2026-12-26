import { useRef, useState } from 'react';
import { followAnswer } from '../../lib/saving-follow-up.setup';
import {
  buildLatestTextSaveState,
  type LatestTextSaveEvent,
  type LatestTextSaveState,
  type LatestTextSaveStatus,
  planNextSave,
  reduceLatestTextSave,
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
  readonly save: (text: string) => Promise<unknown>;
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
  const [status, setStatus] = useState<LatestTextSaveStatus>('saved');

  const apply = (event: LatestTextSaveEvent): void => {
    state.current = reduceLatestTextSave(state.current, event);
    setStatus(selectLatestTextSaveStatus(state.current));
  };

  const clearPending = (): void => {
    clearTimeout(pendingTimer.current);
    pendingTimer.current = undefined;
  };

  const send = (text: string | null): void => {
    if (text === null) return;
    apply({ kind: 'saveStarted', text });
    followAnswer(options.save(text), {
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

  return {
    type: (text) => {
      apply({ kind: 'typed', text });
      clearPending();
      pendingTimer.current = setTimeout(() => {
        pendingTimer.current = undefined;
        send(planNextSave(state.current));
      }, options.pauseMs ?? TEXT_SAVE_PAUSE_MS);
    },
    flush: () => {
      clearPending();
      send(selectUntriedText(state.current));
    },
    retry: () => {
      clearPending();
      send(selectUnsentText(state.current));
    },
    status,
  };
}
