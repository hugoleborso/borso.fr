// @vitest-environment jsdom
import { act, cleanup, render, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createFakeRecordDatabase,
  type FakeRecordDatabase,
} from './fake-record-database.test-utils';

const MEMBER_ID = 'member-1';
const TASKS_PATH = '/api/tasks';
const TASK_DEFAULTS = { status: 'todo', notes: '', dueDate: null };

interface ServerTask {
  readonly id: string;
  readonly title: string;
  readonly notes?: string;
}

const SONG_ID = '0b6f1f5e-3c56-4b8e-9d63-0f5b4b1f2a10';
const FIRST_TASK: ServerTask = { id: 'task-1', title: 'Old title' };

function readTask(body: unknown): ServerTask {
  const fields = Object(body);
  return { id: String(fields.id ?? 'server-id'), title: String(fields.title) };
}

function createServer() {
  const tasks = new Map([[FIRST_TASK.id, FIRST_TASK]]);
  const answers = new Map<string, unknown>();
  const received: string[] = [];
  const server = {
    tasks,
    received,
    isReachable: true,
    isLosingAnswers: false,
    answersInProgress: 0,
    refusedTitle: '',
    otherLists: new Map<string, object>(),
    stuckTitle: '',
    brokenTitle: '',
    handle: async (request: Request): Promise<Response> => {
      if (!server.isReachable) throw new TypeError('Failed to fetch');
      const { pathname } = new URL(request.url);
      if (request.method === 'GET') {
        const listed = [...tasks.values()].map((task) => ({ ...TASK_DEFAULTS, ...task }));
        const body = pathname === TASKS_PATH ? { tasks: listed } : server.otherLists.get(pathname);
        return Response.json(body ?? {});
      }
      const key = request.headers.get('idempotency-key') ?? crypto.randomUUID();
      const body: unknown = request.method === 'DELETE' ? null : await request.json();
      server.received.push(`${request.method} ${pathname}`);
      if (server.answersInProgress > 0) {
        server.answersInProgress -= 1;
        return Response.json({ error: 'write-in-progress' }, { status: 503 });
      }
      const { title } = readTask(body);
      if (title === server.refusedTitle) return Response.json({ error: 'taken' }, { status: 409 });
      if (title === server.brokenTitle) return Response.json({ error: 'broken' }, { status: 500 });
      if (title === server.stuckTitle) throw new TypeError('Failed to fetch');
      if (!answers.has(key)) {
        const id = pathname.split('/')[3] ?? readTask(body).id;
        const { seen: _seen, ...written } = Object(body);
        const task: ServerTask = { ...tasks.get(id), ...written, id };
        if (request.method === 'DELETE') tasks.delete(id);
        else tasks.set(id, task);
        answers.set(key, { task });
      }
      if (server.isLosingAnswers) throw new TypeError('Failed to fetch');
      return Response.json(answers.get(key), { status: request.method === 'POST' ? 201 : 200 });
    },
  };
  return server;
}

function setOnline(isOnline: boolean): void {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
}

async function settle(milliseconds = 0): Promise<void> {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds));
}

async function openApp(database: FakeRecordDatabase, server: ReturnType<typeof createServer>) {
  vi.resetModules();
  vi.stubGlobal('indexedDB', database);
  const { queryClient } = await import('./query-client.setup');
  const taskQueries = await import('./queries/tasks.queries');
  const { stubFetch } = await import('./queries/queries.test-utils');
  const { BandProvider } = await import('./band/band-provider.test-utils');
  const { EMPTY_BAND_ANSWERS } = await import('./band/fake-band-server.test-utils');
  const { bandListKey } = await import('./band/band-lists.core');
  const { readBand, onStorageFailure, sendBandRefusalAgain } = await import('./band/band.setup');
  const { rememberSessionMarker } = await import('./session-marker.adapter');
  rememberSessionMarker();
  for (const [path, body] of Object.entries(EMPTY_BAND_ANSWERS)) server.otherLists.set(path, body);
  stubFetch((request) => server.handle(request));
  const wrapper = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <BandProvider isSendingChanges client={queryClient} memberId={MEMBER_ID}>
      {children}
    </BandProvider>
  );
  const useTasksScreen = () => ({
    list: taskQueries.useTasksList(),
    create: taskQueries.useCreateTask(),
    update: taskQueries.useUpdateTask(),
    remove: taskQueries.useDeleteTask(),
  });
  const { result, unmount } = renderHook<ReturnType<typeof useTasksScreen> | null, unknown>(
    useTasksScreen,
    { wrapper },
  );
  await settle(20);
  return {
    queryClient,
    wrapper,
    onStorageFailure,
    sendAgain: sendBandRefusalAgain,
    tasksKey: bandListKey('tasks'),
    refusals: () => readBand().refusals.listOf(MEMBER_ID),
    screen: () => {
      if (result.current === null) throw new Error('the band is not started');
      return result.current;
    },
    titles: () => result.current?.list.data?.tasks.map((task) => task.title),
    close: () => {
      unmount();
      queryClient.clear();
    },
  };
}

// @FollowsBlueprint test-query-hook
describe('a change made on the tasks screen', () => {
  let database: FakeRecordDatabase;
  let server: ReturnType<typeof createServer>;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    database = createFakeRecordDatabase('key');
    server = createServer();
    setOnline(true);
  });

  afterEach(() => {
    cleanup();
    globalThis.fetch = originalFetch;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('survives a network that drops during the request', async () => {
    const app = await openApp(database, server);
    server.isReachable = false;
    act(() => app.screen().update.mutate({ id: 'task-1', title: 'New title', seen: 'as-shown' }));
    await settle(500);
    expect(app.titles()).toEqual(['New title']);

    server.isReachable = true;
    await settle(60_000);

    expect(server.tasks.get('task-1')?.title).toBe('New title');
    expect(app.titles()).toEqual(['New title']);
    expect(database.rows.size).toBe(0);
  });

  it('says that a full disk did not keep it, and still sends it once the network is back', async () => {
    const app = await openApp(database, server);
    const heard: string[] = [];
    app.onStorageFailure((failure) => heard.push(failure.kind));
    database.fail({ write: new DOMException('full', 'QuotaExceededError') });
    server.isReachable = false;
    act(() => app.screen().update.mutate({ id: 'task-1', title: 'New title', seen: 'as-shown' }));
    await settle(5_000);
    expect(new Set(heard)).toEqual(new Set(['not-kept']));
    expect(app.titles()).toEqual(['New title']);

    server.isReachable = true;
    await settle(60_000);
    expect(server.tasks.get('task-1')?.title).toBe('New title');
  });

  it('survives the application being closed with three writes of one scope waiting', async () => {
    const closed = await openApp(database, server);
    setOnline(false);
    server.isReachable = false;
    act(() => {
      closed.screen().update.mutate({ id: 'task-1', title: 'First', seen: 'as-shown' });
      closed.screen().update.mutate({ id: 'task-1', title: 'Second', seen: 'as-shown' });
      closed.screen().create.mutate({ id: crypto.randomUUID(), title: 'Third' });
    });
    await settle();
    expect(database.rows.size).toBe(3);
    closed.close();
    expect(server.received).toEqual([]);

    setOnline(true);
    server.isReachable = true;
    const reopened = await openApp(database, server);
    await settle(60_000);

    expect(server.received).toEqual([
      'PUT /api/tasks/task-1',
      'PUT /api/tasks/task-1',
      'POST /api/tasks',
    ]);
    expect(reopened.titles()).toEqual(['Second', 'Third']);
    expect(database.rows.size).toBe(0);
  });

  it('adds a task once when the answer of the server is lost', async () => {
    const app = await openApp(database, server);
    server.isLosingAnswers = true;
    act(() => app.screen().create.mutate({ id: crypto.randomUUID(), title: 'Strings' }));
    await settle(500);
    expect(app.titles()).toEqual(['Old title', 'Strings']);

    server.isLosingAnswers = false;
    await settle(60_000);

    expect(server.received.length).toBeGreaterThan(1);
    expect(app.titles()).toEqual(['Old title', 'Strings']);
    expect([...server.tasks.values()].map((task) => task.title)).toEqual(['Old title', 'Strings']);
  });

  it('waits, without giving up, while the server still processes the first send', async () => {
    const app = await openApp(database, server);
    server.answersInProgress = 7;
    act(() => app.screen().create.mutate({ id: crypto.randomUUID(), title: 'Strings' }));
    await settle(10 * 60_000);

    expect(server.received).toHaveLength(8);
    expect(app.refusals()).toEqual([]);
    expect(app.titles()).toEqual(['Old title', 'Strings']);
  });

  it('lets a task added with no network be renamed and deleted before the server knows it', async () => {
    const app = await openApp(database, server);
    setOnline(false);
    server.isReachable = false;
    act(() => {
      app.screen().create.mutate({ id: crypto.randomUUID(), title: 'Kept' });
      app.screen().create.mutate({ id: crypto.randomUUID(), title: 'Dropped' });
    });
    await settle();
    const idOf = (title: string): string =>
      app.screen().list.data?.tasks.find((task) => task.title === title)?.id ?? '';
    act(() => {
      app.screen().update.mutate({ id: idOf('Kept'), title: 'Renamed', seen: 'as-shown' });
      app.screen().remove.mutate({ id: idOf('Dropped') });
    });
    await settle();
    expect(app.titles()).toEqual(['Old title', 'Renamed']);

    setOnline(true);
    server.isReachable = true;
    window.dispatchEvent(new Event('online'));
    await settle(1_000);

    expect([...server.tasks.values()].map((task) => task.title)).toEqual(['Old title', 'Renamed']);
    expect(app.titles()).toEqual(['Old title', 'Renamed']);
  });

  it('stays on the screen throughout when the change before it is refused', async () => {
    const app = await openApp(database, server);
    server.refusedTitle = 'Refused';
    server.stuckTitle = 'Waiting';
    const painted: (string[] | undefined)[] = [];
    act(() => {
      app.screen().update.mutate({ id: 'task-1', title: 'Refused', seen: 'as-shown' });
      app.screen().create.mutate({ id: crypto.randomUUID(), title: 'Waiting' });
    });
    await settle();
    app.queryClient.getQueryCache().subscribe(() => painted.push(app.titles()));
    for (let step = 0; step < 100; step += 1) {
      await settle(50);
      painted.push(app.titles());
    }
    expect(server.received).toContain('POST /api/tasks');
    expect(painted.every((titles) => titles?.includes('Waiting'))).toBe(true);

    server.stuckTitle = '';
    await settle(60_000);
    expect(app.titles()).toEqual(['Old title', 'Waiting']);
  });

  it('is taken back at once when it is refused and nothing came after it', async () => {
    const app = await openApp(database, server);
    server.refusedTitle = 'Refused';
    act(() => app.screen().update.mutate({ id: 'task-1', title: 'Refused', seen: 'as-shown' }));
    await settle();
    expect(app.titles()).toEqual(['Old title']);
  });

  it('is set aside after eight answers of 500, lets a later change of its row leave, and puts its value back when sent again', async () => {
    const app = await openApp(database, server);
    server.brokenTitle = 'Broken';
    act(() => {
      app.screen().update.mutate({ id: 'task-1', title: 'Broken', seen: 'as-shown' });
      app.screen().update.mutate({ id: 'task-1', notes: 'Later', seen: 'as-shown' });
    });
    await settle(110_000);
    expect(server.tasks.get('task-1')).toEqual(FIRST_TASK);
    await settle(40_000);
    expect(server.received).toHaveLength(9);
    expect(server.tasks.get('task-1')).toEqual({ ...FIRST_TASK, notes: 'Later' });
    expect(app.titles()).toEqual(['Old title']);
    const [setAside] = app.refusals();
    expect(setAside).toMatchObject({ status: 500 });

    server.brokenTitle = '';
    app.sendAgain(setAside?.key ?? '');
    await settle(10_000);
    expect(server.tasks.get('task-1')).toEqual({ id: 'task-1', title: 'Broken', notes: 'Later' });
    expect(app.titles()).toEqual(['Broken']);
    expect(app.refusals()).toEqual([]);
  });

  it('leaves nothing of the band in memory when the session ends while it waits', async () => {
    const app = await openApp(database, server);
    server.handle = async () => Response.json({ error: 'session-required' }, { status: 401 });
    act(() => app.screen().update.mutate({ id: 'task-1', title: 'New title', seen: 'as-shown' }));
    await settle(1_000);

    expect(app.queryClient.getQueryData(app.tasksKey)).toBeUndefined();
  });

  it('is not painted over by a read made while it waits', async () => {
    const app = await openApp(database, server);
    server.isLosingAnswers = true;
    server.handle = ((handle) => async (request: Request) => {
      if (request.method !== 'GET') throw new TypeError('Failed to fetch');
      return await handle(request);
    })(server.handle);
    act(() => app.screen().update.mutate({ id: 'task-1', title: 'New title', seen: 'as-shown' }));
    await settle();
    void app.queryClient.invalidateQueries();
    await settle(5_000);
    expect(app.titles()).toEqual(['New title']);
  });

  it.each([
    { order: 'before the server applies it', readTakes: 100, changeTakes: 2_000 },
    { order: 'after the server applied it', readTakes: 2_000, changeTakes: 100 },
  ])(
    'is on a screen whose first read left while it waited and is answered $order',
    async ({ readTakes, changeTakes }) => {
      const app = await openApp(database, server);
      const handle = server.handle;
      server.handle = async (request) => {
        const isRead = request.method === 'GET';
        const answer = isRead ? await handle(request) : null;
        await new Promise((resolve) => setTimeout(resolve, isRead ? readTakes : changeTakes));
        return answer ?? (await handle(request));
      };
      act(() => app.screen().remove.mutate({ id: 'task-1' }));
      await settle();
      act(() => void app.queryClient.resetQueries({ queryKey: app.tasksKey }));
      expect(app.queryClient.getQueryData(app.tasksKey)).toBeUndefined();
      await settle(10_000);

      expect(server.tasks.size).toBe(0);
      expect(app.titles()).toEqual([]);
    },
  );

  it('is on a list opened for the first time while it still waits on the disk', async () => {
    const closed = await openApp(database, server);
    setOnline(false);
    server.isReachable = false;
    act(() => closed.screen().remove.mutate({ id: 'task-1' }));
    await settle();
    closed.close();
    localStorage.clear();

    setOnline(true);
    server.isReachable = true;
    const handle = server.handle;
    server.handle = async (request) => {
      const isRead = request.method === 'GET';
      const answer = isRead ? await handle(request) : null;
      await new Promise((resolve) => setTimeout(resolve, isRead ? 300 : 100));
      return answer ?? (await handle(request));
    };
    database.goSilent();
    const reopened = await openApp(database, server);
    await settle(20);
    database.answerAgain();
    await settle(10_000);
    expect(server.tasks.size).toBe(0);
    expect(reopened.titles()).toEqual([]);
  });

  it('joins the list that was first read before the server had it', async () => {
    const closed = await openApp(database, server);
    setOnline(false);
    server.isReachable = false;
    act(() => closed.screen().create.mutate({ id: crypto.randomUUID(), title: 'Strings' }));
    await settle();
    closed.close();

    setOnline(true);
    server.isReachable = true;
    const handle = server.handle;
    const answers: string[] = [];
    server.handle = async (request) => {
      const isRead = request.method === 'GET';
      const read = isRead ? await handle(request) : null;
      await new Promise((resolve) => setTimeout(resolve, isRead ? 300 : 100));
      if (new URL(request.url).pathname === TASKS_PATH) answers.push(request.method);
      return read ?? (await handle(request));
    };
    const reopened = await openApp(database, server);
    await settle(2_000);

    expect(answers).toEqual(['POST', 'GET', 'GET']);
    expect(reopened.titles()).toEqual(['Old title', 'Strings']);
  });

  it.each([
    ['accepted', 201],
    ['refused', 400],
  ])('never says that a new song was deleted, once late and %s', async (_answer, status) => {
    const { queryClient, wrapper } = await openApp(database, server);
    const { useCreateSong, useSongPreview } = await import('./queries/songs.queries');
    const { failureNoticeOf } = await import('./failure-notice.store');
    const handle = server.handle;
    const previews: number[] = [];
    let isCreated = false;
    server.handle = async (request) => {
      const isPreview = request.url.endsWith('/preview');
      if (request.url.endsWith('/api/songs') && request.method === 'GET') {
        return Response.json({ songs: isCreated ? [{ id: SONG_ID, title: 'New' }] : [] });
      }
      if (request.method === 'GET' && !isPreview) return await handle(request);
      if (isPreview) {
        previews.push(isCreated ? 200 : 404);
        return Response.json({ previewUrl: null }, { status: isCreated ? 200 : 404 });
      }
      await new Promise((resolve) => setTimeout(resolve, 3_500));
      isCreated = status === 201;
      return Response.json({ song: { id: SONG_ID, title: 'New' } }, { status });
    };
    void queryClient.invalidateQueries();
    await settle(100);
    const said = new Set<string | null>();
    const form = renderHook(() => useCreateSong(), { wrapper });
    act(() => form.result.current.mutate({ id: SONG_ID, title: 'New', status: 'idea' }));
    await settle();
    renderHook(() => useSongPreview(SONG_ID, true), { wrapper });
    for (let elapsed = 0; elapsed < 12_000; elapsed += 500) {
      await settle(500);
      said.add(failureNoticeOf(queryClient).readFailedRead());
    }
    expect(previews).toEqual(status === 201 ? [200] : []);
    expect([...said]).toEqual([null]);
  });

  it('opens the page of a refused new song without saying that the song was deleted', async () => {
    const { queryClient, wrapper } = await openApp(database, server);
    await import('../i18n/i18n.setup');
    const { useCreateSong } = await import('./queries/songs.queries');
    const { SongDetailPage } = await import('../routes/catalog/SongDetailPage');
    server.handle = (request) =>
      Promise.resolve(
        request.url.endsWith('/api/songs') && request.method === 'GET'
          ? Response.json({ songs: [] })
          : new Response(null, { status: request.method === 'GET' ? 404 : 400 }),
      );
    void queryClient.invalidateQueries();
    await settle(100);
    const form = renderHook(() => useCreateSong(), { wrapper });
    act(() => form.result.current.mutate({ id: SONG_ID, title: 'New', status: 'idea' }));
    await settle();

    const page = render(
      <MemoryRouter initialEntries={[`/catalog/${SONG_ID}`]}>
        <Routes>
          <Route path="/catalog/:songId" element={<SongDetailPage />} />
        </Routes>
      </MemoryRouter>,
      { wrapper },
    );
    await settle(3_000);
    expect(page.container.textContent).toContain('This song cannot be found.');
  });

  it('is on the first answer of its list, which opens after one read', async () => {
    server.tasks.set('task-2', { id: 'task-2', title: 'Strings' });
    const app = await openApp(database, server);
    const handle = server.handle;
    server.handle = async (request) => {
      if (request.method !== 'GET') await new Promise((resolve) => setTimeout(resolve, 60_000));
      return await handle(request);
    };
    act(() => app.screen().remove.mutate({ id: 'task-1' }));
    act(() => app.screen().update.mutate({ id: 'task-2', title: 'New strings', seen: 'as-shown' }));
    await settle();
    act(() => void app.queryClient.resetQueries({ queryKey: app.tasksKey }));
    await settle(20);

    expect(server.tasks.size).toBe(2);
    expect(app.titles()).toEqual(['New strings']);
    await settle(200_000);
    expect(app.titles()).toEqual(['New strings']);
    expect(server.tasks.size).toBe(1);
  });

  it('lets the list it is made on open, when the first read of that list was on its way', async () => {
    const handle = server.handle;
    server.handle = async (request) => {
      const answer = await handle(request);
      const isRead = request.method === 'GET';
      await new Promise((resolve) => setTimeout(resolve, isRead ? 2_000 : 100));
      return answer;
    };
    const app = await openApp(database, server);
    expect(app.titles()).toBeUndefined();
    act(() => app.screen().create.mutate({ id: crypto.randomUUID(), title: 'Strings' }));
    await settle(10_000);

    expect(app.titles()).toEqual(['Old title', 'Strings']);
  });

  it('shows the saved copy while a read fails on the network, and reads again by itself', async () => {
    const app = await openApp(database, server);
    server.isReachable = false;
    void app.queryClient.invalidateQueries();
    await settle(5_000);
    expect(app.queryClient.getQueryState(app.tasksKey)?.status).toBe('error');
    expect(app.titles()).toEqual(['Old title']);

    server.tasks.set('task-2', { id: 'task-2', title: 'Added elsewhere' });
    server.isReachable = true;
    await settle(60_000);

    expect(app.titles()).toEqual(['Added elsewhere', 'Old title']);
  });

  it('reads again by itself after a dropped read, even when a change was saved in between', async () => {
    const app = await openApp(database, server);
    server.isReachable = false;
    void app.queryClient.invalidateQueries();
    await settle(5_000);
    server.tasks.set('task-2', { id: 'task-2', title: 'Added elsewhere' });
    server.isReachable = true;
    act(() => app.screen().update.mutate({ id: 'task-1', title: 'New title', seen: 'as-shown' }));
    await settle(60_000);

    expect(app.queryClient.getQueryState(app.tasksKey)?.status).toBe('success');
    expect(app.titles()).toEqual(['Added elsewhere', 'New title']);
  });
});
