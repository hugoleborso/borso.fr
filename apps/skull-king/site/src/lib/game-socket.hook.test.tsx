// @vitest-environment jsdom
import { suggestAvatar } from '@domain/pirate-avatar.core';
import { NO_BONUS } from '@domain/scoring.core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameSocket } from './game-socket.hook';
import type { GameView } from './game-view.core';
import { useGame } from './queries/game.queries';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

type Listener = (event: { readonly data?: unknown }) => void;

class FakeSocket {
  static readonly opened: FakeSocket[] = [];
  readonly listeners = new Map<string, Listener>();
  isClosed = false;

  constructor(readonly address: string) {
    FakeSocket.opened.push(this);
  }

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, listener);
  }

  close(): void {
    this.isClosed = true;
    this.listeners.get('close')?.({});
  }
}

function aGame(revision: number, loot: number): GameView {
  return {
    joinCode: 'BRIG',
    phase: 'scoring',
    currentRound: 1,
    players: [
      { id: 'hugo', seat: 0, name: 'Hugo', icon: 'skull', color: 'gold', avatar: suggestAvatar(0) },
    ],
    rounds: [
      {
        number: 1,
        cardCount: 1,
        isKrakenPlayed: false,
        isWhiteWhaleDiscard: false,
        entries: [
          {
            playerId: 'hugo',
            bid: 1,
            bidAdjustment: 0,
            rascalBet: 0,
            isMissed: false,
            tricks: null,
            bonuses: { ...NO_BONUS, loot },
          },
        ],
      },
    ],
    revision,
    hasExpansion: false,
    readAt: '2027-01-01T10:00:00.000Z',
  };
}

const pendingReads: ((response: Response) => void)[] = [];
const fetchStub = vi.fn(
  async () =>
    await new Promise<Response>((resolve) => {
      pendingReads.push(resolve);
    }),
);

const SETTLING_MS = 50;

async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, SETTLING_MS);
    });
  });
}

async function answerRead(index: number, game: GameView): Promise<void> {
  const answer = pendingReads[index];
  if (answer === undefined) throw new Error(`no read number ${index}`);
  answer(Response.json({ game }));
  await settle();
}

async function receive(message: unknown): Promise<void> {
  act(() => {
    FakeSocket.opened.at(-1)?.listeners.get('message')?.({ data: JSON.stringify(message) });
  });
  await settle();
}

const noticeOf = (revision: number) => ({ kind: 'game-changed', joinCode: 'BRIG', revision });

const SOCKET_URL = 'wss://live.example/socket';
const RECONNECT_DELAY_MS = 1_500;

function LootOf({ joinCode }: { readonly joinCode: string }) {
  const game = useGame(joinCode).data;
  return (
    <output data-code={joinCode}>{game?.rounds[0]?.entries[0]?.bonuses.loot ?? 'no game'}</output>
  );
}

interface ProbeProps {
  readonly socketUrl?: string | null;
  readonly joinCode?: string;
  readonly otherCode?: string;
}

function GameProbe({ socketUrl = SOCKET_URL, joinCode = 'BRIG', otherCode }: ProbeProps) {
  useGameSocket(socketUrl, joinCode);
  return (
    <>
      <LootOf joinCode={joinCode} />
      {otherCode !== undefined && <LootOf joinCode={otherCode} />}
    </>
  );
}

const stage: { root: Root | null; client: QueryClient } = {
  root: null,
  client: new QueryClient(),
};
const readShown = (joinCode = 'BRIG') =>
  document.querySelector(`output[data-code="${joinCode}"]`)?.textContent;
const readAddresses = () => FakeSocket.opened.map((socket) => socket.address);

async function show(probe: ProbeProps): Promise<void> {
  act(() => {
    stage.root?.render(
      <QueryClientProvider client={stage.client}>
        <GameProbe {...probe} />
      </QueryClientProvider>,
    );
  });
  await settle();
}

// @FollowsBlueprint test-query-hook
describe('useGameSocket', () => {
  beforeEach(async () => {
    FakeSocket.opened.length = 0;
    pendingReads.length = 0;
    fetchStub.mockClear();
    vi.stubGlobal('WebSocket', FakeSocket);
    vi.stubGlobal('fetch', fetchStub);
    const container = document.createElement('div');
    document.body.append(container);
    stage.root = createRoot(container);
    stage.client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await show({});
  });

  afterEach(() => {
    act(() => stage.root?.unmount());
    vi.useRealTimers();
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  it('reads the game again once on the notice of a change, then shows the new count', async () => {
    await answerRead(0, aGame(1, 0));
    await receive(noticeOf(2));

    expect(fetchStub).toHaveBeenCalledTimes(2);
    await answerRead(1, aGame(2, 1));
    expect(readShown()).toBe('1');
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });

  it('reads nothing on the notice of a revision it already shows', async () => {
    await answerRead(0, aGame(2, 1));
    await receive(noticeOf(2));

    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it('reads the game again when the notice overtakes the first read', async () => {
    await receive(noticeOf(2));

    expect(fetchStub).toHaveBeenCalledTimes(2);
    await answerRead(1, aGame(2, 1));
    await answerRead(0, aGame(1, 0));
    expect(readShown()).toBe('1');
  });

  it('shows a whole game pushed on the socket without reading it', async () => {
    await answerRead(0, aGame(1, 0));
    await receive({ kind: 'game', game: aGame(2, 1) });

    expect(readShown()).toBe('1');
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it('leaves another game alone on a notice, whether it is read or being read', async () => {
    await answerRead(0, aGame(1, 0));
    await show({ otherCode: 'ROSE' });
    await receive(noticeOf(2));
    expect(fetchStub).toHaveBeenCalledTimes(3);
    await answerRead(1, { ...aGame(1, 3), joinCode: 'ROSE' });
    expect(readShown('ROSE')).toBe('3');

    await answerRead(2, aGame(2, 1));
    await receive(noticeOf(3));
    expect(fetchStub).toHaveBeenCalledTimes(4);
  });

  it('opens one socket on the code of the game', () => {
    expect(readAddresses()).toEqual(['wss://live.example/socket?code=BRIG']);
  });

  it('opens no socket without an address or without a code', async () => {
    await show({ socketUrl: null });
    await show({ joinCode: '' });

    expect(FakeSocket.opened).toHaveLength(1);
  });

  it('closes the socket of a game and opens one on the next', async () => {
    await show({ joinCode: 'ROSE' });

    expect(FakeSocket.opened.map((socket) => socket.isClosed)).toEqual([true, false]);
    expect(readAddresses().at(-1)).toBe('wss://live.example/socket?code=ROSE');
  });

  it('opens a new socket a moment after the connection drops', () => {
    vi.useFakeTimers();
    FakeSocket.opened[0]?.close();

    vi.advanceTimersByTime(RECONNECT_DELAY_MS - 1);
    expect(FakeSocket.opened).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.opened).toHaveLength(2);
  });

  it('closes the socket for good when the screen goes away', () => {
    vi.useFakeTimers();
    act(() => stage.root?.unmount());

    expect(FakeSocket.opened[0]?.isClosed).toBe(true);
    vi.advanceTimersByTime(RECONNECT_DELAY_MS);
    expect(FakeSocket.opened).toHaveLength(1);
  });

  it('opens no socket when the screen goes away while it waits to reconnect', () => {
    vi.useFakeTimers();
    FakeSocket.opened[0]?.close();
    act(() => stage.root?.unmount());

    vi.advanceTimersByTime(RECONNECT_DELAY_MS);
    expect(FakeSocket.opened).toHaveLength(1);
  });
});
