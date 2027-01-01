// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, type JSX } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameSocket } from './game-socket.hook';
import { gameKeys } from './queries/game.queries';
import { makeFixtureGame } from './screen-stage.test-utils';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

const ADDRESS = 'wss://live.example.org/socket';
const RETRY_MS = 1_500;
const GAME = makeFixtureGame('bidding', 1);
const CODE = GAME.joinCode;
const NEWER = { ...GAME, revision: GAME.revision + 1 };

class FakeSocket extends EventTarget {
  static readonly opened: FakeSocket[] = [];
  isClosed = false;
  constructor(readonly address: string) {
    super();
    FakeSocket.opened.push(this);
  }
  close(): void {
    this.isClosed = true;
    this.drop();
  }
  drop(): void {
    this.dispatchEvent(new Event('close'));
  }
  say(game: unknown): void {
    this.dispatchEvent(
      new MessageEvent('message', { data: JSON.stringify({ kind: 'game', game }) }),
    );
  }
}

const listAddresses = (): string[] => FakeSocket.opened.map(({ address }) => address);

function getSocket(index: number): FakeSocket {
  const socket = FakeSocket.opened[index];
  if (socket === undefined) throw new Error(`no socket opened at ${String(index)}`);
  return socket;
}

interface TableProps {
  readonly socketUrl?: string | null;
  readonly joinCode?: string;
}

function Table({ socketUrl = ADDRESS, joinCode = CODE }: TableProps): null {
  useQuery({
    queryKey: gameKeys.detail(joinCode),
    queryFn: () => Promise.reject(new Error('this test reads no answer')),
    staleTime: Number.POSITIVE_INFINITY,
  });
  useGameSocket(socketUrl, joinCode);
  return null;
}

// @FollowsBlueprint test-jsdom-gap-stub
describe('useGameSocket', () => {
  const page: { root: Root; client: QueryClient } = {
    root: createRoot(document.createElement('div')),
    client: new QueryClient(),
  };
  const show = (table: JSX.Element | null): void => {
    act(() => {
      page.root.render(<QueryClientProvider client={page.client}>{table}</QueryClientProvider>);
    });
  };
  const readCache = (): unknown => page.client.getQueryData(gameKeys.detail(CODE));

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    vi.stubGlobal('innerWidth', 375);
    vi.stubGlobal('WebSocket', FakeSocket);
    FakeSocket.opened.length = 0;
    page.root = createRoot(document.createElement('div'));
    page.client = new QueryClient();
    page.client.setQueryData(gameKeys.detail(CODE), { server: GAME, pending: [] });
    page.client.setQueryData(gameKeys.detail(''), { server: GAME, pending: [] });
  });

  afterEach(() => {
    show(null);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('opens the socket of the game on the screen', () => {
    show(<Table />);
    expect(listAddresses()).toEqual([`${ADDRESS}?code=${CODE}`]);
  });

  it('opens nothing without an address, or without a game', () => {
    show(<Table socketUrl={null} />);
    show(<Table joinCode="" />);
    expect(listAddresses()).toEqual([]);
  });

  it('puts on the screen the game another phone changed', () => {
    show(<Table />);
    act(() => getSocket(0).say(NEWER));
    expect(readCache()).toEqual({ server: NEWER, pending: [] });
  });

  it('opens the socket again a moment after the network dropped it', () => {
    show(<Table />);
    act(() => getSocket(0).drop());
    act(() => {
      vi.advanceTimersByTime(RETRY_MS - 1);
    });
    expect(FakeSocket.opened).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(FakeSocket.opened).toHaveLength(2);
    act(() => getSocket(1).say(NEWER));
    expect(readCache()).toMatchObject({ server: { revision: NEWER.revision } });
  });

  it('closes the socket of a game left for another, and opens the other one', () => {
    show(<Table />);
    page.client.setQueryData(gameKeys.detail('WXYZ'), { server: GAME, pending: [] });
    show(<Table joinCode="WXYZ" />);
    expect(getSocket(0).isClosed).toBe(true);
    expect(listAddresses().at(-1)).toContain('code=WXYZ');
    act(() => {
      vi.advanceTimersByTime(RETRY_MS);
    });
    expect(FakeSocket.opened).toHaveLength(2);
  });

  it('opens nothing more once the screen is left, even while it waited to try again', () => {
    show(<Table />);
    act(() => getSocket(0).drop());
    show(null);
    act(() => {
      vi.advanceTimersByTime(RETRY_MS);
    });
    expect(FakeSocket.opened).toHaveLength(1);
  });
});
