// @vitest-environment jsdom
import { failureNoticeOf, readToldRefusals } from '../../lib/failure-notice.store';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { i18next } from '../../i18n/i18n.setup';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import {
  listWrites,
  stubBand,
  whenBandIsRead,
  whenBandStarted,
} from '../../lib/band/band-start.test-utils';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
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

const openStubs: FetchStub[] = [];

function answerWith(answer: () => Response, lists: Record<string, object> = {}): FetchStub {
  const other = { ...TASK, id: 'task-2' };
  const stub = stubBand({ '/api/tasks': { tasks: [TASK, other] }, ...lists }, async () => answer());
  openStubs.push(stub);
  return stub;
}

async function renderInBand<Shown>(useShown: () => Shown) {
  const client = createIsolatedQueryClient();
  failureNoticeOf(client);
  const { result } = renderHook(useShown, {
    wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
      <BandProvider isSendingChanges client={client}>
        {children}
      </BandProvider>
    ),
  });
  await whenBandIsRead(client);
  return result;
}

async function readSentBody(stub: FetchStub): Promise<unknown> {
  return await stub.calls
    .find(({ method }) => method !== 'GET')
    ?.clone()
    .json();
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
  it('opens on a blank task, tied to the session it was asked from, until it is closed', async () => {
    answerWith(() => jsonResponse({}));
    const sheet = await renderInBand(useTaskSheet);
    expect(sheet.current).toMatchObject({
      openSheet: null,
      pendingDeletionId: null,
    });
    act(() => sheet.current.openNewTask());
    expect(sheet.current.openSheet).toEqual({
      draftKey: 'new',
      values: BLANK_TASK_FORM,
      seen: null,
      isEditing: false,
    });
    act(() => sheet.current.openNewTask('session-1'));
    expect(sheet.current.openSheet).toEqual({
      draftKey: 'new:session-1',
      values: { ...BLANK_TASK_FORM, sessionId: 'session-1' },
      seen: null,
      isEditing: false,
    });
    act(() => sheet.current.close());
    expect(sheet.current.openSheet).toBeNull();
  });

  it('creates the task of a new sheet, then closes it', async () => {
    const stub = answerWith(() => jsonResponse({ task: TASK }, 201));
    const sheet = await renderInBand(useTaskSheet);
    act(() => sheet.current.openNewTask());
    await act(() => sheet.current.save(FILLED_FORM, null));
    expect(listWrites(stub)).toEqual(['POST /api/tasks']);
    expect(await readSentBody(stub)).toMatchObject({ title: 'Buy strings', dueDate: null });
    expect(sheet.current.openSheet).toBeNull();
  });

  it('updates the task it was opened on, then closes', async () => {
    const stub = answerWith(() => jsonResponse({ task: TASK }));
    const sheet = await renderInBand(useTaskSheet);
    act(() => sheet.current.openTask(TASK));
    expect(sheet.current.openSheet).toEqual({
      draftKey: TASK.id,
      values: formValuesFromTask(TASK),
      seen: TASK,
      isEditing: true,
    });
    await act(() => sheet.current.save(FILLED_FORM, TASK));
    expect(listWrites(stub)).toEqual(['PUT /api/tasks/task-1']);
    expect(await readSentBody(stub)).toEqual({
      title: 'Buy strings',
      songId: null,
      dueDate: null,
      seen: { title: 'Book the van', songId: 's1', dueDate: '2000-01-15T12:00:00.000Z' },
    });
    expect(sheet.current.openSheet).toBeNull();
  });

  it('names the task as the sheet opened on it, not as the phone holds it at the press', async () => {
    const stub = answerWith(() => jsonResponse({ task: TASK }), {
      '/api/tasks': { tasks: [{ ...TASK, title: 'Book the bus' }] },
    });
    const sheet = await renderInBand(useTaskSheet);
    await act(() => sheet.current.save({ ...formValuesFromTask(TASK), title: 'Walk' }, TASK));
    expect(await readSentBody(stub)).toEqual({ title: 'Walk', seen: { title: 'Book the van' } });
  });

  it('sends nothing and stays open when the title is blank', async () => {
    const stub = answerWith(() => jsonResponse({ task: TASK }, 201));
    const sheet = await renderInBand(useTaskSheet);
    act(() => sheet.current.openNewTask());
    await act(() => sheet.current.save(BLANK_TASK_FORM, null));
    expect(listWrites(stub)).toEqual([]);
    expect(sheet.current.openSheet).not.toBeNull();
  });

  it('marks a task to do as done', async () => {
    const stub = answerWith(() => jsonResponse({ task: TASK }));
    const sheet = await renderInBand(useTaskSheet);
    act(() => sheet.current.toggleDone(TASK));
    await waitFor(() => expect(listWrites(stub)).toHaveLength(1));
    expect(listWrites(stub)).toEqual(['PUT /api/tasks/task-1']);
    expect(await readSentBody(stub)).toEqual({ status: 'done', seen: { status: 'todo' } });
  });

  it('deletes a task only once the deletion is confirmed, and closes the sheet opened on it', async () => {
    const stub = answerWith(() => jsonResponse({ ok: true }));
    const sheet = await renderInBand(useTaskSheet);
    act(() => sheet.current.openTask(TASK));
    act(() => sheet.current.confirmDeletion());
    act(() => sheet.current.requestDeletion(TASK));
    expect(sheet.current.pendingDeletionId).toBe(TASK.id);
    act(() => sheet.current.cancelDeletion());
    expect(sheet.current.pendingDeletionId).toBeNull();
    expect(listWrites(stub)).toEqual([]);

    act(() => sheet.current.requestDeletion(TASK));
    act(() => sheet.current.confirmDeletion());
    await waitFor(() => expect(listWrites(stub)).toHaveLength(1));
    expect(listWrites(stub)).toEqual(['DELETE /api/tasks/task-1']);
    expect(sheet.current).toMatchObject({ openSheet: null, pendingDeletionId: null });
  });

  it('keeps the sheet of another task open when a task is deleted', async () => {
    answerWith(() => jsonResponse({ ok: true }));
    const sheet = await renderInBand(useTaskSheet);
    act(() => sheet.current.openTask({ ...TASK, id: 'task-2' }));
    act(() => sheet.current.requestDeletion(TASK));
    act(() => sheet.current.confirmDeletion());
    expect(sheet.current.openSheet?.draftKey).toBe('task-2');
  });

  it('keeps a new sheet open when no deletion waits to be confirmed', async () => {
    answerWith(() => jsonResponse({ ok: true }));
    const sheet = await renderInBand(useTaskSheet);
    act(() => sheet.current.openNewTask());
    act(() => sheet.current.confirmDeletion());
    expect(sheet.current.openSheet?.draftKey).toBe('new');
  });

  it('keeps the sheet of a refused creation open, and leaves the sentence to the notice', async () => {
    answerWith(() => jsonResponse({ error: 'not-found' }, 404));
    const sheet = await renderInBand(useTaskSheet);
    act(() => sheet.current.openNewTask());
    await act(async () => {
      await expect(sheet.current.save(FILLED_FORM, null)).rejects.toMatchObject({ status: 404 });
    });
    expect(sheet.current.openSheet).not.toBeNull();
    await waitFor(() =>
      expect(readToldRefusals()).toMatchObject([{ typedTexts: ['Buy strings'] }]),
    );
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
  it('names no session before the list has come', async () => {
    openStubs.push(stubFetch(() => new Promise(() => undefined)));
    const { result } = renderHook(() => useTaskSessionOptions(), {
      wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
        <BandProvider client={createIsolatedQueryClient()}>{children}</BandProvider>
      ),
    });
    await whenBandStarted();
    expect(result.current).toBeUndefined();
  });

  it('names each session of the list by its kind, its date and its venue', async () => {
    const session = { id: 'session-1', kind: 'practice', date: '2026-05-04', venue: 'Studio' };
    answerWith(() => jsonResponse({}), { '/api/sessions': { sessions: [session] } });
    const options = await renderInBand(useTaskSessionOptions);
    expect(options.current).toEqual([
      { id: 'session-1', label: expect.stringMatching(/^Practice · .+ · Studio$/) },
    ]);
  });
});
