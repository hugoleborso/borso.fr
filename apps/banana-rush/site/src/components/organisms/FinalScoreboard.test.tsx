import { switchLocale } from '@site/i18n/i18n.setup';
import type { BroadcastGame } from '@site/lib/game-broadcast.core';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { FinalScoreboard } from './FinalScoreboard';

const PLAYERS = [
  { id: 'p1', nickname: 'Hugo', avatar: 'chimp', stashBananas: 210, isHost: true, hasBid: false },
  { id: 'p2', nickname: 'Zoe', avatar: 'lemur', stashBananas: 90, isHost: false, hasBid: false },
];

const FINISHED_GAME: BroadcastGame = {
  joinCode: 'ABCD',
  status: 'finished',
  maxPlayers: 4,
  freeSeats: 2,
  winningScore: 200,
  roundTimerSeconds: null,
  crateBananas: 10,
  currentRound: 9,
  roundOpenedAt: null,
  players: PLAYERS,
  lastRound: null,
  rematchJoinCode: null,
  winnerIds: ['p1'],
  viewerId: null,
  viewerBid: null,
};

function readWinnerPanel(winnerIds: string[]): string | undefined {
  const page = document.createElement('div');
  page.innerHTML = renderToStaticMarkup(
    <FinalScoreboard
      game={{ ...FINISHED_GAME, winnerIds }}
      onHome={vi.fn()}
      onRecap={vi.fn()}
      onPlayAgain={vi.fn()}
      playingAgain={false}
    />,
  );
  return page.querySelector('section')?.textContent;
}

describe('FinalScoreboard', () => {
  beforeAll(async () => {
    await switchLocale('fr');
  });

  it('starts with the sentence that names the winner, under their monkey', () => {
    expect(readWinnerPanel(['p1'])).toBe('Hugo gagne la partie');
  });

  it('says only that the top is tied when two players win', () => {
    expect(readWinnerPanel(['p1', 'p2'])).toBe('Égalité au sommet');
  });
});
