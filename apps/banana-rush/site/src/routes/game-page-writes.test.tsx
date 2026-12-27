// @vitest-environment jsdom
import { switchLocale } from '@site/i18n/i18n.setup';
import type { BroadcastGame } from '@site/lib/game-broadcast.core';
import { loadSeat, saveSeat } from '@site/lib/player-session.store';
import { gameKeys } from '@site/lib/queries/game.queries';
import { queryClient } from '@site/lib/query-client.setup';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GamePage } from './GamePage';

const JOIN_CODE = 'ABCD';
const NEXT_JOIN_CODE = 'EFGH';
const ROUND_SECONDS = 30;
const NOW = new Date('2026-01-01T12:00:00.000Z');
const LONG_AGO = '2026-01-01T11:00:00.000Z';
const NETWORK_FAILURE = 'Quelque chose a glissé sur une peau de banane.';

const EXPIRED: BroadcastGame = {
  joinCode: JOIN_CODE,
  status: 'playing',
  maxPlayers: 3,
  freeSeats: 1,
  winningScore: 200,
  roundTimerSeconds: ROUND_SECONDS,
  crateBananas: 30,
  currentRound: 4,
  roundOpenedAt: LONG_AGO,
  players: [
    { id: 'p1', nickname: 'Hugo', avatar: 'chimp', stashBananas: 90, isHost: true, hasBid: false },
    { id: 'p2', nickname: 'Zoe', avatar: 'lemur', stashBananas: 90, isHost: false, hasBid: true },
  ],
  lastRound: null,
  rematchJoinCode: null,
  winnerIds: [],
  viewerId: 'p1',
  viewerBid: null,
};
const NEXT_ROUND: BroadcastGame = {
  ...EXPIRED,
  currentRound: 5,
  roundOpenedAt: NOW.toISOString(),
};
const UNTIMED: BroadcastGame = { ...EXPIRED, roundTimerSeconds: null };
const REMATCH: BroadcastGame = {
  ...UNTIMED,
  status: 'finished',
  winnerIds: ['p1'],
  rematchJoinCode: NEXT_JOIN_CODE,
};

type Answer = () => Promise<Response>;

const failNetwork: Answer = () => Promise.reject(new TypeError('Failed to fetch'));
const refuseOpenRound: Answer = () =>
  Promise.resolve(Response.json({ error: 'round-still-open' }, { status: 409 }));

const server: { answer: Answer; readonly sent: string[] } = { answer: failNetwork, sent: [] };
const page = document.createElement('div');
const mounted: { root: Root | null } = { root: null };

function countSent(path: string): number {
  return server.sent.filter((url) => url.endsWith(path)).length;
}

async function wait(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

async function openGame(game: BroadcastGame): Promise<void> {
  queryClient.setQueryData(gameKeys.detail(JOIN_CODE), game);
  const root = createRoot(page);
  mounted.root = root;
  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/partie/${JOIN_CODE}`]}>
          <Routes>
            <Route path="/partie/:code" element={<GamePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  });
  await wait(100);
}

function closePage(): void {
  act(() => {
    mounted.root?.unmount();
  });
  mounted.root = null;
}

async function press(label: string): Promise<void> {
  const button = [...page.querySelectorAll('button')].find(
    ({ textContent }) => textContent === label,
  );
  act(() => {
    button?.click();
  });
  await wait(100);
}

function readAlert(): string | undefined {
  return page.querySelector('[role="alert"]')?.textContent;
}

describe('GamePage writes', () => {
  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers({ now: NOW });
    await switchLocale('fr');
    localStorage.clear();
    saveSeat(JOIN_CODE, { playerId: 'p1', playerToken: 'token' });
    queryClient.setQueryData(gameKeys.config, { websocketUrl: null });
    server.sent.length = 0;
    server.answer = failNetwork;
    vi.stubGlobal('fetch', (input: RequestInfo | URL) => {
      server.sent.push(input instanceof Request ? input.url : String(input));
      return server.answer();
    });
    document.body.append(page);
  });

  afterEach(() => {
    closePage();
    page.remove();
    queryClient.clear();
    onlineManager.setOnline(true);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('says that a bid made offline failed, until the bid is tried again', async () => {
    onlineManager.setOnline(false);
    await openGame(UNTIMED);
    await press('25');
    expect(readAlert()).toBe(NETWORK_FAILURE);

    server.answer = () => new Promise(() => undefined);
    await press('25');
    expect(readAlert()).toBeUndefined();
  });

  it('drops the failure of a bid once its round is over', async () => {
    await openGame(UNTIMED);
    await press('25');
    expect(readAlert()).toBe(NETWORK_FAILURE);

    act(() => {
      queryClient.setQueryData(gameKeys.detail(JOIN_CODE), { ...UNTIMED, currentRound: 5 });
    });
    await wait(100);
    expect(page.textContent).toContain('Tour 5');
    expect(readAlert()).toBeUndefined();
  });

  it('asks again for a round the server refuses to close, one second after each refusal', async () => {
    server.answer = refuseOpenRound;
    await openGame(EXPIRED);
    expect(countSent('/resolve')).toBe(1);
    await wait(800);
    expect(countSent('/resolve')).toBe(1);
    await wait(300);
    expect(countSent('/resolve')).toBe(2);

    server.answer = () => Promise.resolve(Response.json({ game: NEXT_ROUND }));
    await wait(1_000);
    expect(countSent('/resolve')).toBe(3);
    expect(page.textContent).toContain('Tour 5');
    await wait(5_000);
    expect(countSent('/resolve')).toBe(3);
  });

  it('drops the attempt for a round that another phone closed, and asks at once for the next', async () => {
    await openGame(EXPIRED);
    act(() => {
      queryClient.setQueryData(gameKeys.detail(JOIN_CODE), NEXT_ROUND);
    });
    await wait((ROUND_SECONDS - 1) * 1_000);
    expect(countSent('/resolve')).toBe(1);
    await wait(1_300);
    expect(countSent('/resolve')).toBe(2);
  });

  it('stops asking once the page is closed', async () => {
    await openGame(EXPIRED);
    closePage();
    await wait(5_000);
    expect(countSent('/resolve')).toBe(1);
  });

  it('closes the round once the network is back, when it ended offline', async () => {
    onlineManager.setOnline(false);
    await openGame(EXPIRED);
    await wait(5_000);
    expect(countSent('/resolve')).toBe(0);
    server.answer = () => Promise.resolve(Response.json({ game: NEXT_ROUND }));
    onlineManager.setOnline(true);
    await wait(100);
    expect(countSent('/resolve')).toBe(1);
    expect(page.textContent).toContain('Tour 5');
  });

  it('claims the seat at the next table once the network is back', async () => {
    onlineManager.setOnline(false);
    await openGame(REMATCH);
    await wait(5_000);
    expect(countSent('/seat')).toBe(0);
    onlineManager.setOnline(true);
    await wait(100);
    expect(countSent('/seat')).toBe(1);
  });

  it('claims a refused seat again after one second, then opens the next table', async () => {
    await openGame(REMATCH);
    await wait(800);
    expect(countSent('/seat')).toBe(1);
    const nextTable: BroadcastGame = {
      ...UNTIMED,
      joinCode: NEXT_JOIN_CODE,
      status: 'lobby',
    };
    server.answer = () =>
      Promise.resolve(Response.json({ game: nextTable, playerId: 'p1', playerToken: 'next' }));
    await wait(400);
    expect(countSent('/seat')).toBe(2);
    expect(loadSeat(NEXT_JOIN_CODE)?.playerToken).toBe('next');
    expect(page.textContent).toContain(NEXT_JOIN_CODE);
    await wait(5_000);
    expect(countSent('/seat')).toBe(2);
  });
});
