import type { BoardContent } from '@domain/board.types';
import { useCallback, useRef } from 'react';
import { useSaveDraft } from '../../lib/queries/boards.queries';

interface WaitingSave {
  readonly content: BoardContent;
  readonly timer: ReturnType<typeof setTimeout> | undefined;
}

export interface DraftSaving {
  readonly save: (content: BoardContent, delayMilliseconds: number | null) => void;
  readonly saveOnceGone: (element: HTMLElement | null) => () => void;
}

// @FollowsBlueprint hook-timer-owned-by-handlers
export function useDraftSaving(boardId: string): DraftSaving {
  const { mutate } = useSaveDraft(boardId);
  const waiting = useRef<WaitingSave | null>(null);

  const sendWaiting = useCallback((): void => {
    if (waiting.current === null) return;
    const { content, timer } = waiting.current;
    clearTimeout(timer);
    waiting.current = null;
    mutate(content);
  }, [mutate]);
  const saveOnceGone = useCallback(() => sendWaiting, [sendWaiting]);

  return {
    save: (content, delayMilliseconds) => {
      clearTimeout(waiting.current?.timer);
      const isImmediate = delayMilliseconds === null;
      const timer = isImmediate ? undefined : setTimeout(sendWaiting, delayMilliseconds);
      waiting.current = { content, timer };
      if (isImmediate) sendWaiting();
    },
    saveOnceGone,
  };
}
