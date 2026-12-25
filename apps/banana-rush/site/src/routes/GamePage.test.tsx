// @vitest-environment jsdom
import { switchLocale } from '@site/i18n/i18n.setup';
import type { BroadcastGame, BroadcastOutcome } from '@site/lib/game-broadcast.core';
import { saveSeat } from '@site/lib/player-session.store';
import { gameKeys } from '@site/lib/queries/game.queries';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { GamePage } from './GamePage';

const JOIN_CODE = 'ABCD';

const LOBBY: BroadcastGame = {
  joinCode: JOIN_CODE,
  status: 'lobby',
  maxPlayers: 3,
  freeSeats: 1,
  winningScore: 200,
  roundTimerSeconds: null,
  crateBananas: 30,
  currentRound: 4,
  roundOpenedAt: null,
  players: [
    { id: 'p1', nickname: 'Hugo', avatar: 'chimp', stashBananas: 210, isHost: true, hasBid: false },
    { id: 'p2', nickname: 'Zoe', avatar: 'lemur', stashBananas: 90, isHost: false, hasBid: true },
  ],
  lastRound: null,
  rematchJoinCode: null,
  winnerIds: [],
  viewerId: null,
  viewerBid: null,
};
const PLAYING: BroadcastGame = { ...LOBBY, status: 'playing' };
const FINISHED: BroadcastGame = { ...LOBBY, status: 'finished', winnerIds: ['p1'] };

function buildQuietOutcome(playerId: string): BroadcastOutcome {
  return {
    playerId,
    bid: 10,
    stashBefore: 10,
    stashAfter: 10,
    crateWon: 0,
    tariffPaid: 0,
    tariffReceived: 0,
    busted: false,
  };
}

function openGame(game: BroadcastGame): HTMLElement {
  const queryClient = new QueryClient();
  queryClient.setQueryData(gameKeys.detail(JOIN_CODE), game);
  const page = document.createElement('div');
  page.innerHTML = renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/partie/${JOIN_CODE}`]}>
        <Routes>
          <Route path="/partie/:code" element={<GamePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return page.querySelector('main') ?? page;
}

function listButtons(screen: HTMLElement): readonly string[] {
  return [...screen.querySelectorAll('button')].map((button) => button.textContent);
}

function sitDown(): void {
  saveSeat(JOIN_CODE, { playerId: 'p1', playerToken: 'token' });
}

describe('GamePage', () => {
  beforeAll(async () => {
    await switchLocale('fr');
  });

  beforeEach(() => {
    localStorage.clear();
  });

  it('offers the recap and the way home, and no rematch, to a spectator at the end', () => {
    expect(listButtons(openGame(FINISHED))).toEqual(['Récap', 'Accueil']);
  });

  it('offers the rematch to a player at the end', () => {
    sitDown();
    expect(listButtons(openGame(FINISHED))).toEqual(['Récap', 'Rejouer', 'Accueil']);
  });

  it('shows a spectator the players and the round, with nothing to bid with', () => {
    const screen = openGame(PLAYING);
    expect(screen.querySelectorAll('form, input, button')).toHaveLength(0);
    expect(screen.textContent).toContain('Tour 4');
    expect(screen.textContent).toContain('Hugo');
    expect(screen.textContent).toContain('Zoe');
  });

  it('shows a spectator the players in the result of the last round, from the second on', () => {
    const screen = openGame({
      ...PLAYING,
      lastRound: {
        roundNumber: 3,
        crateBefore: 10,
        crateAfter: 15,
        outcomes: PLAYING.players.map(({ id }) => buildQuietOutcome(id)),
      },
    });
    expect(screen.querySelectorAll('li')).toHaveLength(PLAYING.players.length);
    expect(screen.textContent).toContain('Hugo');
    expect(screen.textContent).toContain('Zoe');
  });

  it('gives a player who has not bid the bid pad', () => {
    sitDown();
    expect(listButtons(openGame(PLAYING))).toContain('Miser');
  });

  it('says a full table is full in place of the form, with the way home', () => {
    const screen = openGame({ ...LOBBY, freeSeats: 0 });
    expect(screen.querySelector('[role="alert"]')?.textContent).toBe('La partie est complète.');
    expect(screen.querySelector('form')).toBeNull();
    expect(listButtons(screen)).toEqual(['Accueil']);
  });

  it('gives a newcomer the form while a seat is free', () => {
    const screen = openGame(LOBBY);
    expect(screen.querySelector('[role="alert"]')).toBeNull();
    expect(listButtons(screen)).toContain('Entrer dans la partie');
  });
});
