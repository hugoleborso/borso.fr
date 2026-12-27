import { readFileSync } from 'node:fs';
import { MONKEY_AVATARS } from '@domain/monkey.core';
import { ErrorNote } from '@site/components/atoms/ErrorNote';
import { AppShell } from '@site/components/organisms/AppShell';
import { GameBoard } from '@site/components/organisms/GameBoard';
import { LobbyPanel } from '@site/components/organisms/LobbyPanel';
import type { BroadcastGame } from '@site/lib/game-broadcast.core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

export const STYLESHEET = readFileSync('site/src/styles/tokens.css', 'utf8');

const CRATE_WON = 470;

const PLAYERS = MONKEY_AVATARS.map((avatar, index) => ({
  id: `p${index}`,
  nickname: 'Constantin-Alexi',
  avatar,
  stashBananas: 498,
  isHost: index === 0,
  hasBid: false,
}));

export const GAME: BroadcastGame = {
  joinCode: 'WMWM',
  status: 'playing',
  maxPlayers: 8,
  freeSeats: 0,
  winningScore: 500,
  roundTimerSeconds: 60,
  crateBananas: 1498,
  currentRound: 12,
  roundOpenedAt: null,
  players: PLAYERS,
  lastRound: {
    roundNumber: 11,
    crateBefore: CRATE_WON,
    crateAfter: 1498,
    outcomes: PLAYERS.map(({ id }, index) => ({
      playerId: id,
      bid: 999,
      stashBefore: 100,
      stashAfter: 211,
      crateWon: index === 0 ? CRATE_WON : 0,
      tariffPaid: 0,
      tariffReceived: 0,
      busted: false,
    })),
  },
  rematchJoinCode: null,
  winnerIds: [],
  viewerId: 'p0',
  viewerBid: null,
};

export function draw(screen: ReactNode): HTMLElement {
  const page = document.createElement('div');
  page.innerHTML = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AppShell>
          <ErrorNote code="unexpected-failure" />
          {screen}
        </AppShell>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return page;
}

export const BOARD = (
  <GameBoard game={GAME} areYouSeated secondsRemaining={60} submitting={false} onBid={vi.fn()} />
);
export const LOBBY = <LobbyPanel game={GAME} isHost starting={false} onStart={vi.fn()} />;
