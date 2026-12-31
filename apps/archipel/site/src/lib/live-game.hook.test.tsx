// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseTableEntryFrame } from '@domain/table-entry.core';
import { announceSeaMode } from './sea/sea-scene.store';
import { TAKEOVER_GRACE_MILLISECONDS } from '@domain/rules/deadline.core';
import type { GameCache } from './game-cache.core';
import { makeFixtureCache, makeFixtureView } from './game-cache.test-utils';
import { MAXIMUM_WAKE_ATTEMPTS, WAKE_RETRY_MILLISECONDS } from './deadline-wake.core';
import { useLiveGame } from './live-game.hook';
import {
  ENTRY_TIMEOUT_MILLISECONDS,
  LOG_CATCH_UP_MILLISECONDS,
  REACTION_SHOWN_MILLISECONDS,
  RECONNECT_DELAY_MILLISECONDS,
} from './live-game.core';
import { gameKeys } from './queries/game.queries';
import { useShownReaction } from './reaction.store';
import { loadTableSounds, playTableSounds } from './table-sound.adapter';
import { pulseForTurn } from './vibration.adapter';

vi.mock('./table-sound.adapter', () => ({
  loadTableSounds: vi.fn(),
  playTableSounds: vi.fn(),
}));
vi.mock('./vibration.adapter', () => ({ pulseForTurn: vi.fn() }));

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const SOCKET_URL = 'wss://live.example/socket';
const CODE = 'KX7PQ';
const TOKEN = 'seat-token';
const NOW = Date.parse('2026-12-21T10:00:00.000Z');

type Listener = (event: { readonly data?: unknown }) => void;

class FakeSocket {
  static readonly CLOSED = 3;
  static readonly OPEN = 1;
  static readonly opened: FakeSocket[] = [];
  readonly CLOSED = FakeSocket.CLOSED;
  readonly url: string;
  readyState = FakeSocket.OPEN;
  closeCount = 0;
  readonly sent: string[] = [];
  readonly listeners = new Map<string, Listener[]>();

  constructor(url: string) {
    this.url = url;
    FakeSocket.opened.push(this);
  }

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  send(frame: string): void {
    this.sent.push(frame);
  }

  close(): void {
    this.closeCount += 1;
    this.readyState = FakeSocket.CLOSED;
  }

  emit(type: string, data?: unknown): void {
    act(() => {
      this.listeners.get(type)?.forEach((listener) => listener({ data }));
    });
  }
}

function latestSocket(): FakeSocket {
  const socket = FakeSocket.opened.at(-1);
  if (socket === undefined) throw new Error('no socket opened');
  return socket;
}

function enterTable(): void {
  latestSocket().emit('open');
  latestSocket().emit('message', JSON.stringify({ kind: 'rematch', code: null }));
  fetchStub.mockClear();
}

interface ProbeProps {
  readonly socketUrl: string | null;
  readonly code: string;
}

function readNoGame(): Promise<GameCache> {
  return new Promise(() => undefined);
}

function LiveProbe({ socketUrl, code }: ProbeProps) {
  useQuery({ queryKey: gameKeys.detail(code), queryFn: readNoGame, staleTime: 'static' });
  useLiveGame(socketUrl, code, TOKEN);
  const reaction = useShownReaction();
  const shown = reaction === null ? 'none' : `shown ${reaction.reaction}`;
  return <output>{shown}</output>;
}

const stage: { root: Root | null; container: HTMLDivElement | null; client: QueryClient | null } = {
  root: null,
  container: null,
  client: null,
};
const fetchStub = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
  async () => await Promise.resolve(new Response('{}', { status: 500 })),
);

function readClient(): QueryClient {
  if (stage.client === null) throw new Error('no query client');
  return stage.client;
}

function seedCache(cache: GameCache): void {
  act(() => {
    readClient().setQueryData(gameKeys.detail(CODE), cache);
  });
}

function readCache(): GameCache | undefined {
  return readClient().getQueryData<GameCache>(gameKeys.detail(CODE));
}

function mountProbe(socketUrl: string | null, code = CODE): void {
  act(() => {
    stage.root?.render(
      <QueryClientProvider client={readClient()}>
        <LiveProbe socketUrl={socketUrl} code={code} />
      </QueryClientProvider>,
    );
  });
}

function unmountProbe(): void {
  act(() => {
    stage.root?.render(null);
  });
}

function listFetched(method: string): string[] {
  return fetchStub.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET') === method)
    .map(([url]) => url);
}

async function advance(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

function setVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

function recordAt(revision: number) {
  return {
    revision,
    actor: { kind: 'clock' },
    action: { type: 'roll' },
    outcome: null,
    at: '2026-12-21T09:00:00.000Z',
    revisionSeen: revision,
  } as const;
}

// @FollowsBlueprint test-hook-probe
describe('useLiveGame', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    FakeSocket.opened.length = 0;
    fetchStub.mockClear();
    vi.mocked(pulseForTurn).mockClear();
    vi.stubGlobal('WebSocket', FakeSocket);
    vi.stubGlobal('fetch', fetchStub);
    const container = document.createElement('div');
    document.body.append(container);
    stage.container = container;
    stage.root = createRoot(container);
    stage.client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    act(() => stage.root?.unmount());
    stage.container?.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('opens nothing without a game code or a socket address', () => {
    mountProbe(SOCKET_URL, '');
    mountProbe(null);
    expect(FakeSocket.opened).toHaveLength(0);
  });

  it('opens the socket of the game with the seat token', () => {
    mountProbe(SOCKET_URL);
    expect(FakeSocket.opened).toHaveLength(1);
    expect(latestSocket().url).toBe(`${SOCKET_URL}?code=${CODE}&token=${TOKEN}`);
  });

  it('enters the table once its socket is open, and not before, and says how the sea is drawn', () => {
    announceSeaMode('still');
    mountProbe(SOCKET_URL);
    expect(latestSocket().sent).toStrictEqual([]);
    latestSocket().emit('open');
    expect(latestSocket().sent.map(parseTableEntryFrame)).toStrictEqual([
      { kind: 'enter', code: CODE, token: TOKEN, sea: 'still' },
    ]);
  });

  it('refetches the game once, on the first message that confirms the entry', () => {
    mountProbe(SOCKET_URL);
    latestSocket().emit('open');
    latestSocket().emit('message', '{"message":"Internal server error"}');
    expect(listFetched('GET')).toHaveLength(0);
    latestSocket().emit('message', JSON.stringify({ kind: 'rematch', code: null }));
    expect(listFetched('GET')).toEqual([`/api/games/${CODE}`]);
    latestSocket().emit('message', JSON.stringify({ kind: 'rematch', code: null }));
    expect(listFetched('GET')).toHaveLength(1);
  });

  it('closes a socket whose entry nothing confirms, so it reconnects', async () => {
    mountProbe(SOCKET_URL);
    latestSocket().emit('open');
    await advance(ENTRY_TIMEOUT_MILLISECONDS - 1);
    expect(latestSocket().closeCount).toBe(0);
    await advance(1);
    expect(latestSocket().closeCount).toBe(1);
  });

  it('keeps a socket whose entry was confirmed', async () => {
    mountProbe(SOCKET_URL);
    enterTable();
    await advance(ENTRY_TIMEOUT_MILLISECONDS);
    expect(latestSocket().closeCount).toBe(0);
  });

  it('forgets the entry of a socket that closed before its confirmation', async () => {
    mountProbe(SOCKET_URL);
    const dropped = latestSocket();
    dropped.emit('open');
    dropped.emit('close');
    await advance(ENTRY_TIMEOUT_MILLISECONDS);
    expect(dropped.closeCount).toBe(0);
  });

  it('feeds pushed messages into the cached game and ignores what it cannot read', () => {
    const cache = makeFixtureCache({ log: [recordAt(99)] });
    seedCache(cache);
    mountProbe(SOCKET_URL);
    latestSocket().emit('message', 'not json');
    latestSocket().emit(
      'message',
      JSON.stringify({
        kind: 'presence',
        connectedSeats: [0],
        absences: [],
        hostSeat: 0,
        spectatorCount: 0,
      }),
    );
    expect(readCache()?.connectedSeats).toEqual([0]);
    expect(readCache()?.view).toBe(cache.view);
    expect(document.querySelector('output')?.textContent).toBe('none');
  });

  it('sounds what changed in the cached game, whether a push or an answer brought it', () => {
    const cache = makeFixtureCache();
    seedCache(cache);
    mountProbe(SOCKET_URL);
    vi.mocked(playTableSounds).mockClear();
    seedCache({ ...cache, log: [recordAt(50)] });
    expect(vi.mocked(playTableSounds)).toHaveBeenCalledWith(['dice']);
  });

  it('loads the sounds only once the table has a game to show', () => {
    vi.mocked(loadTableSounds).mockClear();
    mountProbe(SOCKET_URL);
    act(() => {
      readClient().setQueryData(gameKeys.detail('OTHER'), makeFixtureCache({ code: 'OTHER' }));
    });
    expect(vi.mocked(loadTableSounds)).not.toHaveBeenCalled();
    seedCache(makeFixtureCache());
    expect(vi.mocked(loadTableSounds)).toHaveBeenCalled();
    unmountProbe();
    vi.mocked(loadTableSounds).mockClear();
    mountProbe(SOCKET_URL);
    expect(vi.mocked(loadTableSounds)).toHaveBeenCalledOnce();
  });

  it('leaves the cache empty when no game was fetched yet', () => {
    mountProbe(SOCKET_URL);
    latestSocket().emit(
      'message',
      JSON.stringify({
        kind: 'presence',
        connectedSeats: [0],
        absences: [],
        hostSeat: 0,
        spectatorCount: 0,
      }),
    );
    expect(readCache()).toBeUndefined();
  });

  it('shows a pushed reaction', async () => {
    seedCache(makeFixtureCache());
    mountProbe(SOCKET_URL);
    expect(document.querySelector('output')?.textContent).toBe('none');
    latestSocket().emit(
      'message',
      JSON.stringify({ kind: 'reaction', from: 1, reaction: 'cheer', target: null }),
    );
    expect(document.querySelector('output')?.textContent).toBe('shown cheer');
    await advance(REACTION_SHOWN_MILLISECONDS);
    expect(document.querySelector('output')?.textContent).toBe('none');
  });

  it('fetches the log once when a pushed view runs ahead of it', async () => {
    const cache = makeFixtureCache({ log: [recordAt(1)] });
    seedCache(cache);
    mountProbe(SOCKET_URL);
    enterTable();
    const ahead = { ...cache.view, revision: cache.view.revision + 5 };
    latestSocket().emit('message', JSON.stringify({ kind: 'view', view: ahead, records: [] }));
    latestSocket().emit(
      'message',
      JSON.stringify({
        kind: 'view',
        view: { ...ahead, revision: ahead.revision + 1 },
        records: [],
      }),
    );
    await advance(LOG_CATCH_UP_MILLISECONDS - 1);
    expect(listFetched('GET')).toHaveLength(0);
    await advance(1);
    expect(listFetched('GET')).toEqual([`/api/games/${CODE}`]);
    latestSocket().emit(
      'message',
      JSON.stringify({
        kind: 'view',
        view: { ...ahead, revision: ahead.revision + 2 },
        records: [],
      }),
    );
    await advance(LOG_CATCH_UP_MILLISECONDS);
    expect(listFetched('GET')).toHaveLength(2);
  });

  it('fetches nothing when the pushed view carries the record that follows the log', async () => {
    const revision = makeFixtureView().revision;
    const cache = makeFixtureCache({ log: [recordAt(revision)] });
    seedCache(cache);
    mountProbe(SOCKET_URL);
    enterTable();
    latestSocket().emit(
      'message',
      JSON.stringify({
        kind: 'view',
        view: { ...cache.view, revision: revision + 1 },
        records: [recordAt(revision + 1)],
      }),
    );
    await advance(LOG_CATCH_UP_MILLISECONDS);
    expect(listFetched('GET')).toHaveLength(0);
    expect(readCache()?.log).toHaveLength(2);
  });

  it('fetches nothing when the log already holds the pushed view', async () => {
    const cache = makeFixtureCache({ log: [recordAt(1000)] });
    seedCache(cache);
    mountProbe(SOCKET_URL);
    enterTable();
    latestSocket().emit(
      'message',
      JSON.stringify({ kind: 'view', view: { ...cache.view, revision: 1000 }, records: [] }),
    );
    await advance(LOG_CATCH_UP_MILLISECONDS);
    expect(listFetched('GET')).toHaveLength(0);
  });

  it('reopens a dropped socket and refetches the game', async () => {
    mountProbe(SOCKET_URL);
    latestSocket().emit('close');
    await advance(RECONNECT_DELAY_MILLISECONDS - 1);
    expect(FakeSocket.opened).toHaveLength(1);
    await advance(1);
    expect(FakeSocket.opened).toHaveLength(2);
    expect(listFetched('GET')).toEqual([`/api/games/${CODE}`]);
  });

  it('closes the socket and every timer when the screen leaves', async () => {
    const view = makeFixtureView({
      deadlines: [{ kind: 'turn-timer', seat: 1, at: '2026-12-21T10:00:01.000Z' }],
    });
    const cache = makeFixtureCache({ view, log: [recordAt(1)] });
    seedCache(cache);
    mountProbe(SOCKET_URL);
    enterTable();
    const socket = latestSocket();
    socket.emit(
      'message',
      JSON.stringify({ kind: 'view', view: { ...cache.view, revision: 50 }, records: [] }),
    );
    socket.emit('close');
    unmountProbe();
    expect(socket.closeCount).toBe(1);
    socket.emit('close');
    await advance(RECONNECT_DELAY_MILLISECONDS);
    expect(FakeSocket.opened).toHaveLength(1);
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('refetches when the page shows again and reopens a socket only if it closed', () => {
    mountProbe(SOCKET_URL);
    setVisibility('hidden');
    expect(fetchStub).not.toHaveBeenCalled();
    setVisibility('visible');
    expect(listFetched('GET')).toHaveLength(1);
    expect(FakeSocket.opened).toHaveLength(1);
    latestSocket().readyState = FakeSocket.CLOSED;
    setVisibility('visible');
    expect(FakeSocket.opened).toHaveLength(2);
  });

  it('closes the socket when the browser leaves the page for its back-forward cache, and reopens it with a refetch on return', async () => {
    mountProbe(SOCKET_URL);
    const parked = latestSocket();
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(parked.closeCount).toBe(1);
    parked.emit('close');
    await advance(RECONNECT_DELAY_MILLISECONDS);
    expect(FakeSocket.opened).toHaveLength(1);
    expect(fetchStub).not.toHaveBeenCalled();
    act(() => {
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(FakeSocket.opened).toHaveLength(2);
    expect(listFetched('GET')).toEqual([`/api/games/${CODE}`]);
    act(() => {
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(FakeSocket.opened).toHaveLength(2);
  });

  it('ignores the late close of a socket it has already replaced', async () => {
    mountProbe(SOCKET_URL);
    const parked = latestSocket();
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
      window.dispatchEvent(new Event('pageshow'));
    });
    parked.emit('close');
    await advance(RECONNECT_DELAY_MILLISECONDS);
    expect(FakeSocket.opened).toHaveLength(2);
  });

  it('opens one socket on return from the back-forward cache, whichever of visibility and page show comes first', () => {
    mountProbe(SOCKET_URL);
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    setVisibility('visible');
    expect(FakeSocket.opened).toHaveLength(1);
    act(() => {
      window.dispatchEvent(new Event('pageshow'));
    });
    setVisibility('visible');
    expect(FakeSocket.opened).toHaveLength(2);
  });

  it('stops listening to the page lifecycle once the screen leaves', () => {
    mountProbe(SOCKET_URL);
    unmountProbe();
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(FakeSocket.opened).toHaveLength(1);
  });

  it('does nothing on a page show that no page hide came before', () => {
    mountProbe(SOCKET_URL);
    act(() => {
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(listFetched('GET')).toHaveLength(0);
    expect(FakeSocket.opened).toHaveLength(1);
  });

  it('catches up once for one return from the back-forward cache', () => {
    mountProbe(SOCKET_URL);
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
      window.dispatchEvent(new Event('pageshow'));
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(listFetched('GET')).toHaveLength(1);
    expect(FakeSocket.opened).toHaveLength(2);
  });

  it('throws nothing when the page hides and no socket address is known', () => {
    const thrown: unknown[] = [];
    const recordThrown = (event: ErrorEvent) => {
      event.preventDefault();
      thrown.push(event.error);
    };
    window.addEventListener('error', recordThrown);
    mountProbe(null);
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    window.removeEventListener('error', recordThrown);
    expect(thrown).toStrictEqual([]);
  });

  it('keeps listening when the cached game is dropped', () => {
    seedCache(makeFixtureCache());
    mountProbe(SOCKET_URL);
    expect(() => {
      act(() => {
        readClient().removeQueries({ queryKey: gameKeys.detail(CODE) });
      });
    }).not.toThrow();
  });

  it('pulses once when a pushed view hands the turn to the viewer', () => {
    const base = makeFixtureView({}, { kind: 'seat', seat: 1 });
    const { setup } = base;
    if (setup === null) throw new Error('the fixture is past its setup');
    const turnOf = (seat: 0 | 1) => ({
      ...base,
      setup: { ...setup, step: setup.order.indexOf(seat) },
    });
    seedCache(makeFixtureCache({ view: turnOf(0) }, 1));
    mountProbe(SOCKET_URL);
    const handed = { ...turnOf(1), revision: base.revision + 1 };
    latestSocket().emit('message', JSON.stringify({ kind: 'view', view: handed, records: [] }));
    latestSocket().emit(
      'message',
      JSON.stringify({
        kind: 'view',
        view: { ...handed, revision: handed.revision + 1 },
        records: [],
      }),
    );
    expect(vi.mocked(pulseForTurn)).toHaveBeenCalledOnce();
  });

  it('opens a socket when the page shows and none was ever opened', () => {
    mountProbe(SOCKET_URL);
    unmountProbe();
    FakeSocket.opened.length = 0;
    mountProbe(SOCKET_URL);
    expect(FakeSocket.opened).toHaveLength(1);
  });

  it('wakes the server at the earliest deadline, then again a bounded number of times while nothing moves', async () => {
    const view = makeFixtureView({
      deadlines: [{ kind: 'turn-timer', seat: 1, at: '2026-12-21T10:00:10.000Z' }],
    });
    seedCache(makeFixtureCache({ view, connectedSeats: [0, 1] }));
    mountProbe(SOCKET_URL);
    await advance(9_999);
    expect(listFetched('POST')).toHaveLength(0);
    await advance(1);
    expect(listFetched('POST')).toEqual([`/api/games/${CODE}/advance`]);
    seedCache(makeFixtureCache({ view, connectedSeats: [0] }));
    await advance(WAKE_RETRY_MILLISECONDS - 1);
    expect(listFetched('POST')).toHaveLength(1);
    await advance(1);
    expect(listFetched('POST')).toHaveLength(2);
    await advance(60_000);
    expect(listFetched('POST')).toHaveLength(MAXIMUM_WAKE_ATTEMPTS);
    seedCache(makeFixtureCache({ view: { ...view, revision: view.revision + 1 } }));
    await advance(1);
    expect(listFetched('POST')).toHaveLength(MAXIMUM_WAKE_ATTEMPTS + 1);
    unmountProbe();
    await advance(60_000);
    expect(listFetched('POST')).toHaveLength(MAXIMUM_WAKE_ATTEMPTS + 1);
  });

  it('wakes the server no more when the screen leaves before the wake is answered', async () => {
    const view = makeFixtureView({
      deadlines: [{ kind: 'turn-timer', seat: 1, at: '2026-12-21T10:00:01.000Z' }],
    });
    seedCache(makeFixtureCache({ view, connectedSeats: [0, 1] }));
    mountProbe(SOCKET_URL);
    const wake: { answer: (response: Response) => void } = { answer: () => undefined };
    fetchStub.mockImplementationOnce(
      async () =>
        await new Promise<Response>((resolve) => {
          wake.answer = resolve;
        }),
    );
    await advance(1_000);
    expect(listFetched('POST')).toHaveLength(1);
    unmountProbe();
    wake.answer(new Response('{}', { status: 500 }));
    await advance(60_000);
    expect(listFetched('POST')).toHaveLength(1);
  });

  it('wakes the server when the grace delay of an absent seat runs out, with no new view pushed', async () => {
    seedCache(
      makeFixtureCache({ view: makeFixtureView({ deadlines: [] }), connectedSeats: [0, 1, 3] }),
    );
    mountProbe(SOCKET_URL);
    latestSocket().emit(
      'message',
      JSON.stringify({
        kind: 'presence',
        connectedSeats: [0, 1],
        absences: [{ seat: 3, since: '2026-12-21T10:00:00.000Z' }],
        hostSeat: 0,
        spectatorCount: 0,
      }),
    );
    await advance(TAKEOVER_GRACE_MILLISECONDS - 1);
    expect(listFetched('POST')).toHaveLength(0);
    await advance(1);
    expect(listFetched('POST')).toEqual([`/api/games/${CODE}/advance`]);
  });

  it('replans the wake when the cached game moves on', async () => {
    const first = makeFixtureView({
      deadlines: [{ kind: 'turn-timer', seat: 1, at: '2026-12-21T10:00:10.000Z' }],
    });
    seedCache(makeFixtureCache({ view: first }));
    mountProbe(SOCKET_URL);
    await advance(5_000);
    seedCache(
      makeFixtureCache({ view: { ...first, revision: first.revision + 1, deadlines: [] } }),
    );
    await advance(10_000);
    expect(listFetched('POST')).toHaveLength(0);
    readClient().setQueryData(
      gameKeys.detail('OTHER'),
      makeFixtureCache({ code: 'OTHER', view: first }),
    );
    await advance(10_000);
    expect(listFetched('POST')).toHaveLength(0);
  });

  it('ignores a pushed view before any game is cached', async () => {
    mountProbe(SOCKET_URL);
    enterTable();
    latestSocket().emit(
      'message',
      JSON.stringify({ kind: 'view', view: makeFixtureView(), records: [] }),
    );
    await advance(LOG_CATCH_UP_MILLISECONDS);
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('fetches the log of a game that has none yet', async () => {
    const cache = makeFixtureCache();
    seedCache(cache);
    mountProbe(SOCKET_URL);
    enterTable();
    latestSocket().emit('message', JSON.stringify({ kind: 'view', view: cache.view, records: [] }));
    await advance(LOG_CATCH_UP_MILLISECONDS);
    expect(listFetched('GET')).toHaveLength(1);
  });

  it('refetches without a socket and throws nothing when the page shows and no socket address is known', () => {
    const thrown: unknown[] = [];
    const recordThrown = (event: ErrorEvent) => {
      event.preventDefault();
      thrown.push(event.error);
    };
    window.addEventListener('error', recordThrown);
    mountProbe(null);
    setVisibility('visible');
    window.removeEventListener('error', recordThrown);
    expect(listFetched('GET')).toHaveLength(1);
    expect(FakeSocket.opened).toHaveLength(0);
    expect(thrown).toStrictEqual([]);
  });

  it('moves to the socket of another game when the code changes', () => {
    mountProbe(SOCKET_URL);
    const first = latestSocket();
    mountProbe(SOCKET_URL, 'OTHER');
    expect(first.closeCount).toBe(1);
    expect(latestSocket().url).toBe(`${SOCKET_URL}?code=OTHER&token=${TOKEN}`);
  });
});
