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

/**
 * @Blueprint hook-timer-owned-by-handlers
 * @BlueprintName Hook Whose Timer Is Started And Cleared By Its Own Handlers
 * @BlueprintUsage Use for a timer that begins on one call and ends on another and whose end calls out of React, such as a save, or for a step that repeats. A single timer that ends by changing what React shows is `useSettledValue` of `@borso/shared`.
 * @BlueprintDescription Holds the pending timer in a ref and clears it before each new start, so a second call is never ended by the first one's timer. A ref dies with its component and a timer does not, so the hook also returns the callback its element runs when it leaves the screen, which here saves what was waiting.
 */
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
