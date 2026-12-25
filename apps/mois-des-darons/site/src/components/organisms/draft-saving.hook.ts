import type { BoardContent } from '@domain/board.types';
import { useCallback, useRef } from 'react';
import { useSaveDraft } from '../../lib/queries/boards.queries';

interface WaitingSave {
  readonly content: BoardContent;
  readonly timer: ReturnType<typeof setTimeout> | undefined;
}

export interface DraftSaving {
  readonly save: (content: BoardContent, delayMilliseconds: number | null) => void;
  readonly saveWaiting: () => void;
  readonly saveOnceGone: (element: HTMLElement | null) => () => void;
}

// @FollowsBlueprint hook-timer-owned-by-handlers
export function useDraftSaving(boardId: string): DraftSaving {
  const { mutate } = useSaveDraft(boardId);
  const waiting = useRef<WaitingSave | null>(null);

  const saveWaiting = useCallback(
    (): void => {
      if (waiting.current === null) return;
      const { content, timer } = waiting.current;
      clearTimeout(timer);
      waiting.current = null;
      mutate(content);
    },
    // Stryker disable next-line ArrayDeclaration: equivalent mutant, TanStack Query returns the same `mutate` for as long as the hook lives.
    [mutate],
  );
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, `saveWaiting` keeps the identity of `mutate`, which never changes.
  const saveOnceGone = useCallback(() => saveWaiting, [saveWaiting]);

  return {
    save: (content, delayMilliseconds) => {
      clearTimeout(waiting.current?.timer);
      const isImmediate = delayMilliseconds === null;
      const timer = isImmediate ? undefined : setTimeout(saveWaiting, delayMilliseconds);
      waiting.current = { content, timer };
      if (isImmediate) saveWaiting();
    },
    saveWaiting,
    saveOnceGone,
  };
}
