import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushTasks,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { BLANK_TASK_FORM, type TaskShape } from '../../routes/band/band-tasks.core';
import { useTaskRowLabels, useTaskSessionOptions, useTaskSheet } from './task-sheet.hook';

const FAILURE = 'The change could not be saved. Try again.';
const TASK: TaskShape = {
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Book the van',
  notes: '',
  status: 'todo',
  assigneeId: null,
  songId: 'song-a',
  sessionId: null,
  dueDate: '2020-03-04T12:00:00.000Z',
};
const OTHER_TASK: TaskShape = { ...TASK, id: '00000000-0000-4000-8000-000000000002' };
const FILLED_FORM = { ...BLANK_TASK_FORM, title: 'Buy strings' };
const SESSION = {
  id: 'session-a',
  kind: 'concert',
  date: '2026-11-28T19:00:00.000Z',
  venue: 'Le Klub',
};

function renderWithClient<Result>(useHook: () => Result) {
  const queryClient = createIsolatedQueryClient();
  return renderHook(useHook, {
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}

// @FollowsBlueprint test-query-hook
describe('useTaskSheet', () => {
  let stub: FetchStub | null = null;
  let refusedMethods: readonly string[] = [];

  function listWrites(): readonly Request[] {
    return (stub?.calls ?? []).filter(({ method }) => method !== 'GET');
  }

  beforeEach(() => {
    refusedMethods = [];
    stub = stubFetch((request) =>
      Promise.resolve(
        refusedMethods.includes(request.method)
          ? jsonResponse({}, 500)
          : jsonResponse({ task: TASK }),
      ),
    );
  });

  afterEach(() => {
    stub?.restore();
    stub = null;
  });

  it('opens a blank task, tied to a session only when one is given', () => {
    const { result } = renderWithClient(useTaskSheet);
    expect(result.current.openSheet).toBeNull();
    expect(result.current.pageFailure).toBeNull();
    act(() => result.current.openNewTask());
    expect(result.current.openSheet).toStrictEqual({
      draftKey: 'new',
      values: BLANK_TASK_FORM,
      isEditing: false,
    });
    act(() => result.current.openNewTask('session-a'));
    expect(result.current.openSheet).toStrictEqual({
      draftKey: 'new:session-a',
      values: { ...BLANK_TASK_FORM, sessionId: 'session-a' },
      isEditing: false,
    });
    act(() => result.current.close());
    expect(result.current.openSheet).toBeNull();
  });

  it('creates a new task and closes the sheet', async () => {
    const { result } = renderWithClient(useTaskSheet);
    act(() => result.current.openNewTask());
    await act(() => result.current.save(FILLED_FORM));
    const [write] = listWrites();
    expect(write?.method).toBe('POST');
    expect(await write?.json()).toMatchObject({ title: 'Buy strings' });
    expect(result.current.openSheet).toBeNull();
    expect(result.current.sheetFailure).toBeNull();
    expect(result.current.pageFailure).toBeNull();
  });

  it('changes the open task and closes the sheet', async () => {
    const { result } = renderWithClient(useTaskSheet);
    act(() => result.current.openTask(TASK));
    expect(result.current.openSheet).toMatchObject({
      draftKey: TASK.id,
      values: { title: 'Book the van', dueDate: '2020-03-04' },
      isEditing: true,
    });
    await act(() => result.current.save(FILLED_FORM));
    const [write] = listWrites();
    expect(write?.method).toBe('PUT');
    expect(write?.url).toContain(TASK.id);
    expect(await write?.json()).toMatchObject({ title: 'Buy strings' });
    expect(result.current.openSheet).toBeNull();
  });

  it('writes nothing and stays open when the task has no title', async () => {
    const { result } = renderWithClient(useTaskSheet);
    act(() => result.current.openNewTask());
    await act(() => result.current.save(BLANK_TASK_FORM));
    expect(listWrites()).toHaveLength(0);
    expect(result.current.openSheet).not.toBeNull();
  });

  it('says a refused creation in the open sheet, and forgets it once another task opens', async () => {
    refusedMethods = ['POST'];
    const { result } = renderWithClient(useTaskSheet);
    act(() => result.current.openNewTask());
    await act(async () => {
      await expect(result.current.save(FILLED_FORM)).rejects.toThrow('create 500');
    });
    await waitFor(() => expect(result.current.sheetFailure).toBe(FAILURE));
    expect(result.current.openSheet).not.toBeNull();
    expect(result.current.pageFailure).toBeNull();
    act(() => result.current.openTask(TASK));
    await waitFor(() => expect(result.current.sheetFailure).toBeNull());
  });

  it('keeps the task being typed when the one saved before it is accepted', async () => {
    const { result } = renderWithClient(useTaskSheet);
    act(() => result.current.openNewTask());
    let saving: Promise<void> | undefined;
    act(() => {
      saving = result.current.save(FILLED_FORM);
    });
    act(() => result.current.close());
    act(() => result.current.openNewTask());
    await act(async () => await saving);
    expect(result.current.openSheet).not.toBeNull();
  });

  it('says the first of two creations was refused though the second is accepted', async () => {
    const answers = [jsonResponse({}, 500), jsonResponse({ task: TASK }, 201)].values();
    stub?.restore();
    stub = stubFetch(async () => answers.next().value ?? jsonResponse({ task: TASK }));
    const { result } = renderWithClient(useTaskSheet);
    act(() => result.current.openNewTask());
    const refused = vi.fn();
    act(() => {
      void result.current.save(FILLED_FORM).catch(refused);
      void result.current.save(FILLED_FORM);
    });
    await waitFor(() => expect(result.current.openSheet).toBeNull());
    expect(refused).toHaveBeenCalledOnce();
    expect(result.current.pageFailure).toBe(FAILURE);
  });

  it('toggles a task, and says a refusal on the page until a sheet opens', async () => {
    refusedMethods = ['PUT'];
    const { result } = renderWithClient(useTaskSheet);
    act(() => result.current.toggleDone(TASK));
    await waitFor(() => expect(result.current.pageFailure).toBe(FAILURE));
    const [write] = listWrites();
    expect(write?.url).toContain(TASK.id);
    expect(await write?.json()).toStrictEqual({ status: 'done' });
    act(() => result.current.openTask(TASK));
    await waitFor(() => expect(result.current.sheetFailure).toBeNull());
  });

  it('asks before a deletion, and drops the question when it is cancelled', async () => {
    const { result } = renderWithClient(useTaskSheet);
    act(() => result.current.confirmDeletion());
    act(() => result.current.requestDeletion(TASK));
    expect(result.current.pendingDeletionId).toBe(TASK.id);
    act(() => result.current.cancelDeletion());
    expect(result.current.pendingDeletionId).toBeNull();
    await flushTasks();
    expect(listWrites()).toHaveLength(0);
  });

  it('closes the sheet of the deleted task, and says a refused deletion on the page', async () => {
    refusedMethods = ['DELETE'];
    const { result } = renderWithClient(useTaskSheet);
    act(() => result.current.openTask(TASK));
    act(() => result.current.requestDeletion(TASK));
    act(() => result.current.confirmDeletion());
    expect(result.current.pendingDeletionId).toBeNull();
    expect(result.current.openSheet).toBeNull();
    await waitFor(() => expect(result.current.pageFailure).toBe(FAILURE));
    expect(listWrites()[0]?.url).toContain(TASK.id);
    act(() => result.current.openTask(OTHER_TASK));
    await waitFor(() => expect(result.current.sheetFailure).toBeNull());
  });

  it('keeps the sheet of another task open through a deletion', async () => {
    const { result } = renderWithClient(useTaskSheet);
    act(() => result.current.openTask(OTHER_TASK));
    act(() => result.current.requestDeletion(TASK));
    act(() => result.current.confirmDeletion());
    expect(result.current.openSheet?.draftKey).toBe(OTHER_TASK.id);
    await waitFor(() => expect(listWrites()).toHaveLength(1));
    expect(result.current.sheetFailure).toBeNull();
  });

  it('says nothing while a toggle waits or once it is saved', async () => {
    const { result } = renderWithClient(useTaskSheet);
    act(() => result.current.toggleDone(TASK));
    await waitFor(() => expect(listWrites()).toHaveLength(1));
    expect(result.current.pageFailure).toBeNull();
  });
});

describe('the words beside a task', () => {
  let stub: FetchStub | null = null;

  beforeEach(async () => {
    await i18next.changeLanguage('en');
    stub = stubFetch(() => Promise.resolve(jsonResponse({ sessions: [SESSION] })));
  });

  afterEach(() => {
    stub?.restore();
    stub = null;
  });

  it('names the due date, the lateness and the song of a task', () => {
    const { result } = renderWithClient(() =>
      useTaskRowLabels([{ id: 'song-a', title: 'Valerie' }]),
    );
    expect(result.current.dueLabelOf(TASK)).toBe('Mar 4');
    expect(result.current.isOverdue(TASK)).toBe(true);
    expect(result.current.isOverdue({ ...TASK, dueDate: '2999-01-01T12:00:00.000Z' })).toBe(false);
    expect(result.current.songTitleOf(TASK)).toBe('Valerie');
  });

  it('offers no session before they load, then each one by its label', async () => {
    const { result } = renderWithClient(useTaskSessionOptions);
    expect(result.current).toStrictEqual([]);
    await waitFor(() => expect(result.current).toHaveLength(1));
    expect(result.current[0]?.id).toBe('session-a');
    expect(result.current[0]?.label).toContain('Le Klub');
  });
});
