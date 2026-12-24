import type { BoardContent } from '@domain/board.types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildBoard, buildBoardContent } from '../../../../test/board-content-utils';
import {
  type Board,
  useBoards,
  useCreateBoard,
  useSaveDraft,
  useUnsavedDraft,
} from './boards.queries';

const STORED = buildBoardContent({ name: 'Stocké' });
const FIRST = buildBoardContent({ name: 'Premier' });
const SECOND = buildBoardContent({ name: 'Second' });

interface PendingRequest {
  readonly method: string;
  readonly answer: (response: Response) => void;
}

function openBoards() {
  const pending: PendingRequest[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(
      async (_input, init) =>
        await new Promise<Response>((resolve) => {
          pending.push({ method: init?.method ?? 'GET', answer: resolve });
        }),
    ),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const onCreated = vi.fn<(boardId: string) => void>();
  const { result } = renderHook(
    () => ({
      boards: useBoards(),
      creation: useCreateBoard(onCreated),
      saving: useSaveDraft('board'),
      unsaved: useUnsavedDraft('board'),
    }),
    {
      wrapper: ({ children }: { readonly children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  const answerNext = async (method: string, response: Response) => {
    const isNext = (request: PendingRequest) => request.method === method;
    await waitFor(() => {
      expect(pending.some(isNext)).toBe(true);
    });
    const [next] = pending.splice(pending.findIndex(isNext), 1);
    await act(async () => {
      next?.answer(response);
      await Promise.resolve();
    });
  };
  return {
    result,
    onCreated,
    answerNext,
    answerList: async (...boards: readonly Board[]) => {
      await answerNext('GET', Response.json({ boards, members: [] }));
    },
    save: async (content: BoardContent) => {
      await act(async () => {
        result.current.saving.mutate(content);
        await Promise.resolve();
      });
    },
    listNames: () => result.current.boards.data?.boards.map(({ draft }) => draft?.name),
  };
}

const refuse = () => Response.json({ error: 'unexpected-failure' }, { status: 500 });
const accept = (draft: BoardContent) =>
  Response.json({ board: buildBoard({ id: 'board', draft }) });

async function openStoredBoard() {
  const opened = openBoards();
  await opened.answerList(buildBoard({ id: 'board', draft: STORED }));
  await waitFor(() => {
    expect(opened.listNames()).toEqual(['Stocké']);
  });
  return opened;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-query-hook
describe('useSaveDraft', () => {
  it('goes back to what the server holds once two saves in a row have failed', async () => {
    const { result, answerNext, save, listNames } = await openStoredBoard();
    await save(FIRST);
    await save(SECOND);
    await answerNext('PUT', refuse());
    expect(listNames()).toEqual(['Second']);
    expect(result.current.unsaved?.failure).toBeNull();
    await answerNext('PUT', refuse());
    await waitFor(() => {
      expect(result.current.unsaved?.failure).toMatchObject({ code: 'unexpected-failure' });
    });
    expect(listNames()).toEqual(['Stocké']);
    expect(result.current.unsaved?.content).toEqual(SECOND);
  });

  it('goes back to the first of two saves when only the second fails', async () => {
    const { result, answerNext, save, listNames } = await openStoredBoard();
    await save(FIRST);
    await save(SECOND);
    await answerNext('PUT', accept(FIRST));
    await answerNext('PUT', refuse());
    await waitFor(() => {
      expect(result.current.unsaved?.failure).not.toBeNull();
    });
    expect(listNames()).toEqual(['Premier']);
  });

  it('keeps the second of two saves on the screen while only the first is stored', async () => {
    const { result, answerNext, save, listNames } = await openStoredBoard();
    await save(FIRST);
    await save(SECOND);
    await answerNext('PUT', accept(FIRST));
    await waitFor(() => {
      expect(result.current.unsaved?.stored).toEqual(FIRST);
    });
    expect(listNames()).toEqual(['Second']);
    await answerNext('PUT', accept(SECOND));
    await waitFor(() => {
      expect(result.current.unsaved).toBeNull();
    });
    expect(listNames()).toEqual(['Second']);
  });
});

describe('useCreateBoard', () => {
  it('keeps the new board when a list read before it answers after it', async () => {
    const { result, onCreated, answerNext, answerList, listNames } = await openStoredBoard();
    act(() => {
      void result.current.boards.refetch();
      result.current.creation.mutate(FIRST);
    });
    const created = buildBoard({ id: 'created', draft: FIRST });
    await answerNext('POST', Response.json({ board: created }, { status: 201 }));
    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith('created');
    });
    await answerList(buildBoard({ id: 'board', draft: STORED }));
    await waitFor(() => {
      expect(result.current.boards.isFetching).toBe(false);
    });
    expect(listNames()).toEqual(['Premier', 'Stocké']);
  });
});
