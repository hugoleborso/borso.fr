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

  constructor() {
    FakeSocket.opened.push(this);
  }

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, listener);
  }

  close(): void {
    this.listeners.clear();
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

function GameProbe() {
  useGameSocket('wss://live.example/socket', 'BRIG');
  const game = useGame('BRIG').data;
  return <output>{game?.rounds[0]?.entries[0]?.bonuses.loot ?? 'no game'}</output>;
}

const stage: { root: Root | null } = { root: null };
const readShown = () => document.querySelector('output')?.textContent;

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
    const root = createRoot(container);
    stage.root = root;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <GameProbe />
        </QueryClientProvider>,
      );
    });
    await settle();
  });

  afterEach(() => {
    act(() => stage.root?.unmount());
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
});
