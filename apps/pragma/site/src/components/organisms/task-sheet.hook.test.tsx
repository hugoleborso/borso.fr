// @vitest-environment jsdom
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { i18next } from '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushTasks,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { sessionKeys } from '../../lib/queries/sessions.queries';
import {
  BLANK_TASK_FORM,
  formValuesFromTask,
  type TaskShape,
} from '../../routes/band/band-tasks.core';
import { useTaskRowLabels, useTaskSessionOptions, useTaskSheet } from './task-sheet.hook';

const TASK: TaskShape = {
  id: 'task-1',
  title: 'Book the van',
  notes: '',
  status: 'todo',
  assigneeId: null,
  songId: 's1',
  sessionId: null,
  dueDate: '2000-01-15T12:00:00.000Z',
};
const FILLED_FORM = { ...BLANK_TASK_FORM, title: 'Buy strings' };

function buildWrapper(queryClient: QueryClient) {
  return function PageAround({ children }: { readonly children: ReactNode }): JSX.Element {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

const openStubs: FetchStub[] = [];

function stubServer(handler: Parameters<typeof stubFetch>[0]): FetchStub {
  const stub = stubFetch(handler);
  openStubs.push(stub);
  return stub;
}

function answerWith(answer: () => Response): FetchStub {
  return stubServer(async () => answer());
}

function renderSheet() {
  return renderHook(() => useTaskSheet(), { wrapper: buildWrapper(createIsolatedQueryClient()) })
    .result;
}

function listRequests({ calls }: FetchStub): string[] {
  return calls.map((request) => `${request.method} ${new URL(request.url).pathname}`);
}

beforeEach(async () => {
  await i18next.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  for (const stub of openStubs.splice(0)) stub.restore();
});

// @FollowsBlueprint test-query-hook
describe('useTaskSheet', () => {
  it('opens on a blank task, tied to the session it was asked from, until it is closed', () => {
    const sheet = renderSheet();
    expect(sheet.current).toMatchObject({
      openSheet: null,
      pendingDeletionId: null,
      pageError: null,
      sheetError: null,
    });
    act(() => sheet.current.openNewTask());
    expect(sheet.current.openSheet).toEqual({
      draftKey: 'new',
      values: BLANK_TASK_FORM,
      isEditing: false,
    });
    act(() => sheet.current.openNewTask('session-1'));
    expect(sheet.current.openSheet).toEqual({
      draftKey: 'new:session-1',
      values: { ...BLANK_TASK_FORM, sessionId: 'session-1' },
      isEditing: false,
    });
    act(() => sheet.current.close());
    expect(sheet.current.openSheet).toBeNull();
  });

  it('creates the task of a new sheet, then closes it', async () => {
    const stub = answerWith(() => jsonResponse({ task: TASK }, 201));
    const sheet = renderSheet();
    act(() => sheet.current.openNewTask());
    await act(() => sheet.current.save(FILLED_FORM));
    expect(listRequests(stub)).toEqual(['POST /api/tasks']);
    expect(await stub.calls[0]?.json()).toMatchObject({ title: 'Buy strings', dueDate: null });
    expect(sheet.current.openSheet).toBeNull();
  });

  it('updates the task it was opened on, then closes', async () => {
    const stub = answerWith(() => jsonResponse({ task: TASK }));
    const sheet = renderSheet();
    act(() => sheet.current.openTask(TASK));
    expect(sheet.current.openSheet).toEqual({
      draftKey: TASK.id,
      values: formValuesFromTask(TASK),
      isEditing: true,
    });
    await act(() => sheet.current.save(FILLED_FORM));
    expect(listRequests(stub)).toEqual(['PUT /api/tasks/task-1']);
    expect(await stub.calls[0]?.json()).toMatchObject({ title: 'Buy strings' });
    expect(sheet.current.openSheet).toBeNull();
  });

  it('sends nothing and stays open when the title is blank', async () => {
    const stub = answerWith(() => jsonResponse({ task: TASK }, 201));
    const sheet = renderSheet();
    act(() => sheet.current.openNewTask());
    await act(() => sheet.current.save(BLANK_TASK_FORM));
    expect(listRequests(stub)).toEqual([]);
    expect(sheet.current.openSheet).not.toBeNull();
  });

  it('marks a task to do as done', async () => {
    const stub = answerWith(() => jsonResponse({ task: TASK }));
    const sheet = renderSheet();
    act(() => sheet.current.toggleDone(TASK));
    await flushTasks();
    expect(listRequests(stub)).toEqual(['PUT /api/tasks/task-1']);
    expect(await stub.calls[0]?.json()).toEqual({ status: 'done' });
  });

  it('deletes a task only once the deletion is confirmed, and closes the sheet opened on it', async () => {
    const stub = answerWith(() => jsonResponse({ ok: true }));
    const sheet = renderSheet();
    act(() => sheet.current.openTask(TASK));
    act(() => sheet.current.confirmDeletion());
    act(() => sheet.current.requestDeletion(TASK));
    expect(sheet.current.pendingDeletionId).toBe(TASK.id);
    act(() => sheet.current.cancelDeletion());
    expect(sheet.current.pendingDeletionId).toBeNull();
    await flushTasks();
    expect(listRequests(stub)).toEqual([]);

    act(() => sheet.current.requestDeletion(TASK));
    act(() => sheet.current.confirmDeletion());
    await flushTasks();
    expect(listRequests(stub)).toEqual(['DELETE /api/tasks/task-1']);
    expect(sheet.current).toMatchObject({ openSheet: null, pendingDeletionId: null });
  });

  it('keeps the sheet of another task open when a task is deleted', async () => {
    answerWith(() => jsonResponse({ ok: true }));
    const sheet = renderSheet();
    act(() => sheet.current.openTask({ ...TASK, id: 'task-2' }));
    act(() => sheet.current.requestDeletion(TASK));
    act(() => sheet.current.confirmDeletion());
    await flushTasks();
    expect(sheet.current.openSheet?.draftKey).toBe('task-2');
  });

  it('keeps a refused creation for the open sheet, then for the page, until another sheet opens', async () => {
    answerWith(() => jsonResponse({ error: 'not-found' }, 404));
    const sheet = renderSheet();
    act(() => sheet.current.openNewTask());
    await act(async () => {
      await expect(sheet.current.save(FILLED_FORM)).rejects.toThrow('create 404');
    });
    expect(sheet.current.openSheet).not.toBeNull();
    expect(sheet.current.sheetError).toMatchObject({ status: 404 });
    expect(sheet.current.pageError).toBeNull();

    act(() => sheet.current.close());
    expect(sheet.current.pageError).toMatchObject({ status: 404 });

    act(() => sheet.current.openTask(TASK));
    await flushTasks();
    expect(sheet.current.sheetError).toBeNull();
  });

  it('keeps the error of an answer it cannot read', async () => {
    answerWith(() => new Response('not json', { status: 200 }));
    const sheet = renderSheet();
    act(() => sheet.current.toggleDone(TASK));
    await flushTasks();
    expect(sheet.current.pageError).toBeInstanceOf(SyntaxError);
  });
});

describe('useTaskRowLabels', () => {
  it('names the due day, whether it is past, and the song of a task', () => {
    const { result } = renderHook(() => useTaskRowLabels([{ id: 's1', title: 'Naima' }]));
    expect(result.current.dueLabelOf(TASK)).toBe('Jan 15');
    expect(result.current.isOverdue(TASK)).toBe(true);
    expect(result.current.isOverdue({ ...TASK, dueDate: null })).toBe(false);
    expect(result.current.songTitleOf(TASK)).toBe('Naima');
  });
});

describe('useTaskSessionOptions', () => {
  it('names no session before the list has come', () => {
    stubServer(() => new Promise(() => undefined));
    const { result } = renderHook(() => useTaskSessionOptions(), {
      wrapper: buildWrapper(createIsolatedQueryClient()),
    });
    expect(result.current).toEqual([]);
  });

  it('names each session of the list by its kind, its date and its venue', () => {
    stubServer(() => new Promise(() => undefined));
    const queryClient = createIsolatedQueryClient();
    const session = { id: 'session-1', kind: 'practice', date: '2026-05-04', venue: 'Studio' };
    queryClient.setQueryData(sessionKeys.list(), { sessions: [session] });
    const { result } = renderHook(() => useTaskSessionOptions(), {
      wrapper: buildWrapper(queryClient),
    });
    expect(result.current).toEqual([
      { id: 'session-1', label: expect.stringMatching(/^Practice · .+ · Studio$/) },
    ]);
  });
});
